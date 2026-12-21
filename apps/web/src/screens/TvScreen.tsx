import { totiGpu } from '../tv/totiGpu';
import { createToti, selectToti, totiEnabled, type LocalVoice } from '../tv/toti';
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
import { SoundToggle } from '../components/SoundToggle';
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { holdUpdates } from '../pwa/updates';
import { displayName, tileName } from '../tv/describe';
import { BoardView } from '../components/BoardView';
import { TileView } from '../components/TileView';
import { botPersona } from '../game/bots';
import {
  FirstIcon,
  PauseIcon,
  PlayIcon,
  StepBackIcon,
  StepForwardIcon,
  TrashIcon,
  VoiceIcon,
  TvIcon,
} from '../components/icons';
import { usePianoMusic } from '../piano/usePianoMusic';
import { safeStorage, useMusicPrefs } from '../musica/useMusicPrefs';
import {
  addToArchive,
  loadArchive,
  markReviewed,
  recordingOf,
  removeFromArchive,
  setArchiveAccuracy,
  type ArchivedGame,
} from '../tv/archive';
import { isRevision, TV_ORIGIN_NAMES } from '../tv/banner';
import { computeAccuracy } from '../tv/accuracy';
import {
  CHALLENGE_SECONDS,
  challengeLine,
  solutionLine,
  challengeSolvedLine,
  selectHighlights,
  transitionLines,
  summaryIntro,
  summaryScript,
  type Highlights,
} from '../tv/highlights';
import { detectMissedChances, missKey, type MissedChance, type PuzzleOutcome } from '../game/missedChances';
import {
  JEROGLIFIC_GAP,
  OFFER_SECONDS,
  badgeLine,
  declineLine,
  errorKind,
  missFromStep,
  missedTilesKey,
  offerLine,
  puzzleOf,
  recordLine,
  starsLine,
  verdictLine,
} from '../tv/jeroglifics';
import { StarsPanel } from '../components/StarsPanel';
import {
  MAX_STARS,
  loadStars,
  recordPuzzle,
  saveStars,
  starsFor,
  type PuzzleKind,
  type StarResult,
  type StarState,
} from '../tv/stars';
import { syncStars } from '../cloud/starSync';
import { useCloudContext } from '../cloud/useCloud';
import { QuizScreen } from './QuizScreen';
import { LEVEL_NAMES, liveMove, movePlan, moveTiming, newLiveGame, step, turnTiming, type BroadcastStep, type MoveFrame } from '../tv/broadcast';
import { useTileFlight } from '../tv/useTileFlight';
import { EMPTY_MEMORY, type CommentContext, type CommentMemory, type Line } from '../tv/commentary';
import { replayStates, type Recording } from '../tv/recording';
import { createAnnouncer, fetchAudioLocally, prepareSummaryVoices, type Announcer, type VoiceMode } from '../tv/veus';
import { setVarietySalt } from '../tv/variety';
import { reusableVoices } from '../tv/voiceStore';

/** La música de la TV, a una part del volum dels jocs: sota les veus dels comentaristes. */
const TV_MUSIC_SHARE = 0.6;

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
  /** El teu nom a Remigi: l'àlies de la classificació d'estrelles. */
  playerName?: string;
}

const VOICE_KEY = 'remigi:tv-veu';
/** Si es veu el text de les veus (els subtítols): per defecte, no. */
const TEXT_KEY = 'remigi:tv-text';
/** La introducció i un marge de frases per començar mentre es prepara la resta. */
const SUMMARY_START_VOICES = 5;

function preparePuzzleResult(announcer: Announcer | null, kind: PuzzleKind): void {
  const lines = kind === 'repte'
    ? [challengeSolvedLine(), starsLine(2), starsLine(1), starsLine(0)]
    : [
        verdictLine('resolt'), starsLine(3), starsLine(2), starsLine(1), starsLine(0),
        verdictLine('ensenyat'), verdictLine('abandonat'), verdictLine('curt'),
      ];
  for (const line of lines) announcer?.prepare(line.text, line.speaker, line.reuseAudio);
}

function loadShowText(): boolean {
  try {
    return localStorage.getItem(TEXT_KEY) === 'si';
  } catch {
    return false;
  }
}

const ORIGIN_NAMES = TV_ORIGIN_NAMES;

const SPEAKER_NAMES: Record<Line['speaker'], string> = { elia: 'Èlia', grau: 'Grau' };

function loadVoiceMode(): VoiceMode {
  try {
    const value = localStorage.getItem(VOICE_KEY);
    return value === 'cap' ? 'cap' : 'matxa';
  } catch {
    return 'matxa';
  }
}

/** Com es mira una partida gravada: el resum de moments destacats o la partida sencera. */
type ViewMode = 'resum' | 'sencera';

/** Tot el que cal per al resum d'una partida del jugador (vegeu `tv/highlights.ts`). */
interface SummaryPlan {
  states: GameState[];
  highlights: Highlights;
  accuracy: { accuracy: number; errors: number; decisions: number };
  intro: Line[];
}

type Source =
  | { kind: 'arxiu'; entry: ArchivedGame; recording: Recording; mode: ViewMode; plan?: SummaryPlan }
  | { kind: 'directe'; players: number; id: number };

/** Vegeu `tv/banner.ts`: només revisions de partides de debò del jugador. */
export { isRevision };

function loadRevisions(store: ReturnType<typeof safeStorage>): ArchivedGame[] {
  return loadArchive(store).filter(isRevision);
}

/** El jugador (humà) de la gravació, si n'hi ha: les partides seves tenen resum. */
function focusOf(recording: Recording) {
  return recording.start.players.find((player) => player.kind === 'human');
}


export function TvScreen({ onHome, openId = null, playerName = '' }: Props) {
  const store = safeStorage();
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [toti, setToti] = useState(totiEnabled);
  const [checkingGpu, setCheckingGpu] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [archive, setArchive] = useState<ArchivedGame[]>(() => loadRevisions(store));
  const [stars, setStars] = useState<StarState>(() => loadStars(store));
  /*
   * Les estrelles d'ara, en memòria: si l'emmagatzematge no funciona, el
   * compte continua bé dins de la sessió (no es torna a llegir del disc).
   */
  const current = useRef(stars);
  const keep = (state: StarState) => {
    current.current = state;
    saveStars(store, state);
    setStars(state);
  };
  const alias = playerName || cloud?.user?.firstName || '';

  /* Amb el compte: ajunta les estrelles amb la classificació i hi puja les pendents. */
  const sync = (signedIn: string) => {
    syncStars(signedIn, alias, current.current)
      .then((merged) => {
        if (JSON.stringify(merged) !== JSON.stringify(current.current)) keep(merged);
      })
      .catch((error) => console.warn('Estrelles:', error));
  };
  useEffect(() => {
    if (uid) sync(uid);
    // En entrar a la TV i en entrar amb el compte.
  }, [uid]);

  /* Un jeroglífic de la repetició acabat: estrelles, ratxa i, amb compte, la classificació. */
  const awardStars = (outcome: PuzzleOutcome, hints: number, kind: PuzzleKind = 'jeroglific'): StarResult => {
    const result = recordPuzzle(current.current, starsFor(outcome, hints, kind), MAX_STARS[kind]);
    keep(result.state);
    if (uid) sync(uid);
    return result;
  };
  const [source, setSource] = useState<Source | null>(null);
  /* Mentre es prepara un resum (cal analitzar la partida si encara no s'havia fet). */
  const [preparing, setPreparing] = useState<string | null>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !openId) return;
    opened.current = true;
    const entry = loadRevisions(store).find((item) => item.id === openId);
    if (entry) void watch(entry, 'resum');
    // Només en obrir la pantalla.
  }, [openId]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!toti || source) return;
    let cancelled = false;
    void totiGpu().then((adapter) => {
      if (cancelled || adapter) return;
      selectToti(false);
      setToti(false);
      setVoiceNotice('En Toti necessita una GPU compatible amb WebGPU. Continua en Grau de Matxa.');
    });
    return () => { cancelled = true; };
  }, [source, toti]);

  if (source) {
    return (
      <TvErrorBoundary
        key={source.kind === 'arxiu' ? `${source.entry.id}-${source.mode}` : `directe-${source.id}`}
        onExit={() => {
          setToti(totiEnabled());
          setArchive(loadRevisions(store));
          setSource(null);
        }}
      >
        <TvViewer
          source={source}
          onPuzzleDone={awardStars}
          onExit={() => {
            setToti(totiEnabled());
            setArchive(loadRevisions(store));
            setSource(null);
          }}
        />
      </TvErrorBoundary>
    );
  }

  async function watch(entry: ArchivedGame, mode: ViewMode) {
    const recording = recordingOf(entry);
    if (!recording) {
      setNotice('Aquesta gravació no es pot llegir. L’he treta de l’arxiu.');
      setArchive(removeFromArchive(store, entry.id));
      return;
    }
    setNotice('');
    /* Cada partida, comentaris seus: la llavor tria les variants de les frases. */
    setVarietySalt(recording.start.seed);
    const focus = focusOf(recording);
    if (mode === 'sencera' || !focus) {
      setSource({ kind: 'arxiu', entry, recording, mode: 'sencera' });
      return;
    }
    // El resum necessita els moments del jugador; les gravacions velles encara no els tenen.
    let result = entry.moments && entry.accuracy !== undefined
      ? { accuracy: entry.accuracy, errors: entry.errors ?? 0, decisions: entry.decisions ?? 0, moments: entry.moments }
      : null;
    if (!result) {
      setPreparing(entry.id);
      result = await computeAccuracy(recording, focus.id);
      setPreparing(null);
      if (!result) return;
      setArchive(setArchiveAccuracy(store, entry.id, result));
    }
    const states = replayStates(recording);
    const highlights = selectHighlights(states, focus.id, result.moments);
    const accuracy = { accuracy: result.accuracy, errors: result.errors, decisions: result.decisions };
    const intro = summaryIntro(recording.start, focus.id, entry.origin, accuracy, highlights);
    setSource({ kind: 'arxiu', entry, recording, mode: 'resum', plan: { states, highlights, accuracy, intro } });
  }

  return (
    <section className="card pantalla-mode tv-lobby">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>
          <span className="tv-titol-icona" aria-hidden="true">
            <TvIcon />
          </span>{' '}
          Remigi TV
        </h2>
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
      </div>
      <p className="muted">
        Els moments clau de les teves partides, amb l’Èlia i en {toti ? 'Toti' : 'Grau'}. Descobreix les jugades decisives,
        resol els «Ho veus?» i els jeroglífics, i guanya estrelles.
      </p>

      <details className="tv-toti">
        <summary>Veus · Èlia i {toti ? 'Toti' : 'Grau'}</summary>
        <p>En Toti és una veu sintètica que substitueix en Grau. La GPU del dispositiu genera els comentaris amb WebGPU. La primera frase pot trigar uns minuts. L’Èlia continua en línia amb Matxa.</p>
        <p>Escolta una mostra de l’Èlia i en Toti sense baixar el model.</p>
        <audio preload="none" controls aria-label="Mostra de les veus sintètiques de l’Èlia i en Toti"
          src={import.meta.env.BASE_URL+'toti-v1/duet.mp3'} />
        <p>La primera vegada es baixen uns 105 MB amb el motor. Si el dispositiu no admet en Toti, tornarà a parlar en Grau de Matxa.</p>
        <p className="small">F5-CaTTS Small del BSC, adaptat a ONNX. En activar-lo acceptes la{' '}
          <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+'toti-v1/llicencia.txt'}>llicència Open RAIL-M</a>, incloses les restriccions de l’apartat 5 i l’annex A.{' '}
          <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+'toti-v1/mit.txt'}>Vocos, F5-TTS i ONNX Runtime</a>
        </p>
        <button type="button" className="secondary" aria-pressed={toti}
          disabled={checkingGpu}
          onClick={async () => {
            setVoiceNotice('');
            if (!toti) {
              setCheckingGpu(true);
              const adapter = await totiGpu();
              setCheckingGpu(false);
              if (!adapter) {
                setVoiceNotice('En Toti necessita una GPU compatible amb WebGPU. Continua en Grau de Matxa.');
                return;
              }
            }
            if (selectToti(!toti)) setToti(!toti);
            else setVoiceNotice('No s’ha pogut desar la veu en aquest dispositiu.');
          }}>{checkingGpu ? 'Comprovant WebGPU…' : toti ? 'Torna a en Grau' : 'Activa en Toti'}</button>
      </details>
      {voiceNotice && <p className="tv-voice-notice" role="status">{voiceNotice}</p>}

      <StarsPanel stars={stars} />

      <h3>Les teves partides</h3>
      {notice && (
        <p className="small" role="status">
          {notice}
        </p>
      )}
      {archive.length === 0 ? (
        <p className="notice tv-buida">
          La Remigi TV encara no s’ha activat. S’activarà quan acabis una partida, sigui de la lliga, la
          partida del dia, un repte o joc lliure: llavors la podràs tornar a veure aquí amb comentaris i
          fer-ne els jeroglífics per guanyar estrelles.
        </p>
      ) : (
        <ul className="tv-arxiu">
          {archive.map((entry) => (
            <li key={entry.id} className="tv-arxiu-partida">
              <span className="tv-arxiu-info">
                <strong>
                  {entry.names.map(displayName).join(' · ')}
                  {entry.reviewed !== undefined && (
                    <span className="partida-revisada" title="Ja l’has mirada fins al final">
                      {' '}
                      ✓ Revisada
                    </span>
                  )}
                </strong>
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
                {entry.names.length > 0 && entry.data.players.some((player) => player.k === 'human') ? (
                  <>
                    <button
                      type="button"
                      className="amb-icona"
                      disabled={preparing !== null}
                      onClick={() => void watch(entry, 'resum')}
                      title="Els moments destacats i les jugades que se t’han escapat"
                    >
                      <PlayIcon />
                      {preparing === entry.id ? 'Preparant…' : 'Resum'}
                    </button>
                  </>
                ) : (
                  <button type="button" className="amb-icona" onClick={() => void watch(entry, 'resum')}>
                    <PlayIcon />
                    Mira-la
                  </button>
                )}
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

/** Moviments per endavant de què es preparen les veus (partida sencera i en directe). */
const LOOKAHEAD = 3;

/** Les frases d'un moviment que es diuen abans, durant o després de veure'l (vegeu `Line.at`). */
function linesAt(step: BroadcastStep, when: 'abans' | 'durant' | 'després'): Line[] {
  return step.comment.lines.filter((line) => (line.at ?? 'després') === when);
}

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
  | {
      kind: 'revela';
      /** El pas de la jugada (vegeu `movePlan`): la taula, la fitxa que es mou i les ampliades. */
      frame: MoveFrame;
      /** Les fitxes que baixen del faristol (totes les de la jugada). */
      ids: ReadonlySet<string>;
      /** Les fitxes de la taula que ja s'han aixecat per canviar de grup. */
      moved: ReadonlySet<string>;
      /** Les fitxes del faristol que acaben d'arribar a la taula (fan el salt). */
      fresh: ReadonlySet<string>;
      /** És la solució del «Ho veus?» (la jugada que hi havia), no el que es va fer. */
      solution?: boolean;
    }
  | {
      kind: 'repte';
      left: number;
      ask: Line;
    }
  | { kind: 'jeroglific'; left: number; ask: Line };

/** Què diu la franja d'estat a cada pas d'una jugada (vegeu `movePlan`). */
function revealStatus(name: string, frame: MoveFrame): string {
  const of = frame.groups > 1 ? ` (grup ${frame.group} de ${frame.groups})` : '';
  const many = frame.tiles.length > 1;
  if (frame.kind === 'aixeca' && frame.tiles.length > 0) {
    const what = many ? `${frame.tiles.length} fitxes` : tileName(frame.tiles[0]);
    return `${name} agafa ${what} de la taula…${of}`;
  }
  if (frame.kind === 'mou') return `${name} ${many ? 'les porta' : 'la porta'} a un altre grup…${of}`;
  if (frame.fromRack.length > 0) {
    const count = frame.fromRack.length;
    return `${name} completa el grup amb ${count} ${count === 1 ? 'fitxa' : 'fitxes'} del faristol${of}`;
  }
  return `${name} completa el grup${of}`;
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

function TvViewer({
  source,
  onExit,
  onPuzzleDone,
}: {
  source: Source;
  onExit(): void;
  /** Un jeroglífic de la repetició acabat: se n'apunten les estrelles (vegeu `tv/stars.ts`). */
  onPuzzleDone(outcome: PuzzleOutcome, hints: number, kind?: PuzzleKind): StarResult;
}) {
  const live = source.kind === 'directe';
  const store = safeStorage();
  const start = useMemo<GameState>(() => {
    const game = source.kind === 'arxiu' ? source.recording.start : newLiveGame(source.players);
    setVarietySalt(game.seed);
    return game;
  }, [source]);
  const engine = useRef<RemigiEngine>(createEngine());
  /* Si és una partida del jugador, la retransmissió és la seva (vegeu `CommentContext`). */
  const plan = source.kind === 'arxiu' ? source.plan : undefined;
  const context = useMemo<CommentContext>(() => {
    if (source.kind !== 'arxiu') return {};
    const human = focusOf(source.recording);
    return { origin: source.entry.origin, focusId: human?.id, ...(source.plan ? { summary: true, accuracy: source.plan.accuracy } : {}) };
  }, [source]);
  const shown = useMemo(() => new Set(plan?.highlights.indexes ?? []), [plan]);
  /* Al resum, les parades: just després de cada moment destacat. */
  const stops = useMemo(() => (plan ? plan.highlights.indexes.map((index) => index + 1) : []), [plan]);
  /* La frase de l'Èlia després d'un salt del resum (la diu a la posició `at`). */
  const [jump, setJump] = useState<{ at: number; lines: Line[] } | null>(null);
  /* «Mostra-ho»: acaba abans d'hora la pausa per buscar la jugada. */
  const reveal = useRef(false);
  /*
   * El «Ho veus?» jugable: la taula i el faristol d'aquell moment, a la
   * pantalla dels jeroglífics, amb compte enrere. En acabar, si s'ha resolt.
   */
  const [challenge, setChallenge] = useState<{ miss: MissedChance; playerId: string; name: string; turn: number } | null>(null);
  const finishChallenge = useRef<((result: { solved: boolean; hints: number }) => void) | null>(null);
  const finishChallengeResult = useCallback((outcome: PuzzleOutcome, hints: number) => {
    finishChallenge.current?.({ solved: outcome === 'resolt', hints });
  }, []);
  /* Els jeroglífics de la partida (al final del resum). */
  const [quiz, setQuiz] = useState<MissedChance[] | null>(null);
  const [quizNotice, setQuizNotice] = useState('');
  /*
   * Els jeroglífics de la repetició (vegeu `tv/jeroglifics.ts`): el de cada
   * moviment (calculat un sol cop), els que ja s'han ofert (per no repetir el
   * mateix torn rere torn), la resposta a la pregunta del mig de la pantalla i
   * el jeroglífic que s'està fent.
   */
  const puzzles = useRef(new Map<number, MissedChance | null>());
  const offered = useRef(new Map<string, number>());
  const lastOffer = useRef(Number.NEGATIVE_INFINITY);
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const [puzzle, setPuzzle] = useState<{ miss: MissedChance; playerId: string; name: string; turn: number } | null>(null);
  const finishPuzzle = useRef<((result: { outcome: PuzzleOutcome; hints: number }) => void) | null>(null);
  const finishPuzzleResult = useCallback((outcome: PuzzleOutcome, hints: number) => {
    finishPuzzle.current?.({ outcome, hints });
  }, []);
  /* Les estrelles guanyades en aquesta revisió (jeroglífics i «Ho veus?»), per al final. */
  const sessionStars = useRef(0);
  const puzzleDone = useRef(onPuzzleDone);
  puzzleDone.current = (outcome, hints, kind) => {
    const result = onPuzzleDone(outcome, hints, kind);
    sessionStars.current += result.earned;
    return result;
  };
  /* Els passos calculats fins ara, i la memòria del comentarista després de cada un. */
  const steps = useRef<BroadcastStep[]>([]);
  const memories = useRef<CommentMemory[]>([EMPTY_MEMORY]);
  const [position, setPosition] = useState(0);
  /* L'espectador decideix quan comença el resum. */
  const [playing, setPlaying] = useState(!plan);
  const [preparing, setPreparing] = useState<{ done: number; total: number | null; leftS?: number } | null>(
    plan ? { done: 0, total: null } : null,
  );
  /* Les frases que s'estan dient (o les últimes que s'han dit) i quina sona ara. */
  const [caption, setCaption] = useState<{ lines: readonly Line[]; speaking: number | null } | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'cap' });
  const [stopped, setStopped] = useState('');
  const [toti, setToti] = useState(totiEnabled);
  const [totiStatus, setTotiStatus] = useState('');
  const [totiFailed, setTotiFailed] = useState(false);
  const totiEngine = useRef<LocalVoice | null>(null);
  if (toti) totiEngine.current ??= createToti(setTotiStatus);
  const [waitingVoice, setWaitingVoice] = useState(false);
  const [voice, setVoice] = useState<VoiceMode>(loadVoiceMode);
  /* Mode cinema: el text de les veus surt a sobre de la taula, com uns subtítols, només si es vol. */
  const [showText, setShowText] = useState<boolean>(loadShowText);
  /* Si el text no hi cap, la frase que es diu ara es manté a la vista (i es pot desplaçar). */
  const subtitles = useRef<HTMLDivElement>(null);
  const toggleText = () => {
    setShowText((was) => {
      try {
        localStorage.setItem(TEXT_KEY, was ? 'no' : 'si');
      } catch {
        // Sense emmagatzematge, la tria dura mentre duri la pantalla.
      }
      return !was;
    });
  };
  const [musicPrefs, setMusicPrefs] = useMusicPrefs();
  const announcer = useRef<Announcer | null>(null);
  announcer.current ??= createAnnouncer(voice, undefined, {
    onWaiting: setWaitingVoice,
    prefetch: fetchAudioLocally,
    voiceStore: reusableVoices,
    toti: totiEngine.current ?? undefined,
    onTotiFailure() {
      setToti(false);
      setTotiFailed(true);
      selectToti(false);
    },
  });
  const saved = useRef(false);

  const state = position === 0 ? start : steps.current[position - 1].after;
  const current = position === 0 ? null : steps.current[position - 1];
  const finished = state.status === 'finished';
  /* Vista fins al final: la revisió d'aquesta partida ja està feta (a l'arxiu i a l'historial). */
  const atEnd = finished && position === steps.current.length;
  /* En acabar la revisió, al mig de la taula, les estrelles que s'hi han guanyat. */
  const [finalStars, setFinalStars] = useState<number | null>(null);
  useEffect(() => {
    if (!atEnd || source.kind !== 'arxiu') return;
    markReviewed(store, source.entry.id);
    setFinalStars(sessionStars.current);
    const timer = setTimeout(() => setFinalStars(null), 4500);
    return () => clearTimeout(timer);
  }, [atEnd, source]);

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
        // Al resum, només s'analitzen els moments que es mostren: els salts són ràpids.
        const analyse = !plan || shown.has(index);
        const result = step(before, move, index, memories.current[index], undefined, context, analyse);
        steps.current.push(result.step);
        memories.current.push(result.memory);
        return result.step;
      } catch {
        return null; // Una gravació malmesa: la reproducció s'atura aquí.
      }
    },
    [source, start, context, plan, shown],
  );

  /** El jeroglífic que es podria fer abans del moviment `index` (només a les repeticions). */
  /*
   * Al resum, una errada que torna a deixar la mateixa peça (o peces) del
   * faristol que una errada anterior és el mateix problema: no es torna a
   * preguntar ni a comentar.
   */
  const repeatedAt = useCallback(
    (index: number): boolean => {
      if (!plan || !plan.highlights.errors.has(index) || index >= steps.current.length) return false;
      const key = missedTilesKey(steps.current[index]);
      if (key === null) return false;
      return [...plan.highlights.errors].some(
        (earlier) => earlier < index && earlier < steps.current.length && missedTilesKey(steps.current[earlier]) === key,
      );
    },
    [plan],
  );

  const puzzleAt = useCallback(
    (index: number): MissedChance | null => {
      if (source.kind !== 'arxiu') return null;
      // Al resum, només a les errades grans del jugador (més de 2 fitxes o
      // grans canvis a la taula); les petites són «Ho veus?».
      if (plan && !plan.highlights.errors.has(index)) return null;
      if (!puzzles.current.has(index)) {
        const at = index < steps.current.length ? steps.current[index] : null;
        if (!at) return null;
        if (!plan) puzzles.current.set(index, puzzleOf(at));
        else if (repeatedAt(index) || errorKind(at) !== 'jeroglific') puzzles.current.set(index, null);
        else {
          /*
           * El trencaclosques més gran; si és el mateix que el d'una errada
           * anterior (ja ofert), la jugada sencera, perquè sigui un jeroglífic nou.
           */
          const part = puzzleOf(at);
          const seen =
            part !== null &&
            [...plan.highlights.errors].some((earlier) => {
              if (earlier >= index || earlier >= steps.current.length) return false;
              if (errorKind(steps.current[earlier]) !== 'jeroglific') return false;
              const other = puzzleOf(steps.current[earlier]);
              return other !== null && missKey(other) === missKey(part);
            });
          puzzles.current.set(index, part && !seen ? part : missFromStep(at, index + 1));
        }
      }
      return puzzles.current.get(index) ?? null;
    },
    [source, plan, repeatedAt],
  );

  /** Les frases d'un moviment ja vist, sense parlar de l'errada si és repetida. */
  const commentsAt = useCallback(
    (index: number, when: 'abans' | 'durant' | 'després'): Line[] => {
      const at = steps.current[index];
      if (!at) return [];
      const lines = linesAt(at, when);
      return repeatedAt(index) ? lines.filter((line) => !line.miss) : lines;
    },
    [repeatedAt],
  );

  /** L'anunci d'en Grau per al jeroglífic del moviment `index`. */
  const offerLineAt = useCallback(
    (index: number): Line | null => {
      const miss = puzzleAt(index);
      if (!miss) return null;
      const before = steps.current[index].before;
      const player = before.players[before.currentPlayer];
      return offerLine(displayName(player.name), miss.tilesUsed, player.id === context.focusId, index);
    },
    [puzzleAt, context],
  );

  /** L'explicació d'en Grau de la solució del «Ho veus?» del moviment `index`. */
  const solutionLineAt = useCallback(
    (index: number): Line | null => {
      const at = index < steps.current.length ? steps.current[index] : null;
      if (!at?.solution || repeatedAt(index) || errorKind(at) !== 'repte') return null;
      const player = at.before.players[at.before.currentPlayer];
      return solutionLine(displayName(player.name), at.solution.text, index);
    },
    [repeatedAt],
  );

  /*
   * Si s'ofereix el jeroglífic ara: el mateix jeroglífic (les mateixes fitxes)
   * no es torna a oferir torn rere torn, i a la partida sencera n'hi ha com a
   * molt un cada `JEROGLIFIC_GAP` moviments. Tornant enrere es torna a oferir.
   */
  const shouldOffer = useCallback(
    (index: number): MissedChance | null => {
      const miss = puzzleAt(index);
      if (!miss) return null;
      const key = missKey(miss);
      const seen = offered.current.get(key);
      if (seen !== undefined && seen !== index) return null;
      if (seen === undefined && !plan && index > lastOffer.current && index - lastOffer.current < JEROGLIFIC_GAP) return null;
      offered.current.set(key, index);
      lastOffer.current = index;
      return miss;
    },
    [puzzleAt, plan],
  );

  /* Un cop començat, es continuen preparant les veus fora de la vista. */
  const started = useRef(!plan);
  const startNow = useCallback(() => {
    started.current = true;
    setPreparing(null);
    setPlaying(true);
  }, []);
  useEffect(() => {
    if (!plan || source.kind !== 'arxiu' || !announcer.current) return;
    const locutor = announcer.current;
    const controller = new AbortController();
    const { signal } = controller;
    const moves = source.recording.moves;
    if (!started.current) setPreparing({ done: 0, total: null });
    void (async () => {
      let until = performance.now() + 30;
      for (let index = steps.current.length; index < moves.length; index++) {
        if (signal.aborted) return;
        if (!ensureStep(index)) break;
        if (performance.now() > until) {
          await wait(0);
          until = performance.now() + 30;
        }
      }
      if (signal.aborted) return;
      if (voice === 'cap') {
        if (!started.current) setPreparing({ done: 0, total: 0 });
        return;
      }
      const script = summaryScript(
        plan.states,
        moves,
        plan.intro,
        plan.highlights,
        (index) => (repeatedAt(index) ? steps.current[index].comment.lines.filter((line) => !line.miss) : index < steps.current.length ? steps.current[index].comment.lines : []),
        offerLineAt,
        solutionLineAt,
        repeatedAt,
        context.focusId,
      );
      if (!started.current) setPreparing({ done: 0, total: script.length });
      const since = performance.now();
      let preparedFirstResult = false;
      await prepareSummaryVoices(script, locutor, signal, (done) => {
        if (!preparedFirstResult && done >= Math.min(SUMMARY_START_VOICES, script.length)) {
          preparedFirstResult = true;
          for (const index of plan.highlights.indexes) {
            if (!plan.highlights.errors.has(index) || repeatedAt(index)) continue;
            if (puzzleAt(index)) {
              preparePuzzleResult(locutor, 'jeroglific');
              break;
            }
            const step = steps.current[index];
            if (step && errorKind(step) === 'repte') {
              preparePuzzleResult(locutor, 'repte');
              break;
            }
          }
        }
        const leftS = done >= 3 && done < script.length
          ? Math.max(1, Math.round(((performance.now() - since) / done) * (script.length - done) / 1000))
          : undefined;
        if (!started.current) setPreparing({ done, total: script.length, leftS });
      });
    })();
    return () => controller.abort();
  }, [plan, source, ensureStep, offerLineAt, solutionLineAt, repeatedAt, puzzleAt, voice, context.focusId]);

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
      /** Diu (o deixa llegir) unes frases, mostrant-les als subtítols. */
      const say = async (said: readonly Line[]) => {
        for (let i = 0; i < said.length && !cancelled; i++) {
          const line = said[i];
          setCaption({ lines: said, speaking: i });
          if (voice === 'cap' || line.quiet) await wait(readingMs(line));
          else await announcer.current?.speak(line.text, line.speaker, line.reuseAudio);
          if (!cancelled) await wait(250);
        }
        if (!cancelled && said.length > 0) setCaption({ lines: said, speaking: null });
      };
      /*
       * En arribar aquí: la presentació del resum, el salt (l'Èlia explica què
       * ha passat entremig) o l'anàlisi d'en Grau del moviment que s'acaba de
       * veure, amb la jugada a la taula i les fitxes oblidades marcades.
       */
      const arrival =
        plan && position === 0
          ? plan.intro
          : jump && jump.at === position
            ? jump.lines
            : current
              ? commentsAt(position - 1, 'després')
              : [];
      /*
       * Al resum, si el moviment següent no és un moment destacat, la taula salta
       * fins al pròxim (o fins al final) i l'Èlia diu què ha passat entremig.
       */
      if (plan && !shown.has(position) && position < (source.kind === 'arxiu' ? source.recording.moves.length : 0)) {
        await say(arrival);
        if (cancelled) return;
        const target = plan.highlights.indexes.find((index) => index > position) ?? plan.states.length - 1;
        while (steps.current.length < target && ensureStep(steps.current.length)) {
          /* calculant (sense anàlisi: ràpid) */
        }
        const to = Math.min(target, steps.current.length);
        const lines = transitionLines(plan.states, position, to, context.focusId ?? '', plan.highlights.errors.has(to) && !repeatedAt(to));
        setJump(lines.length ? { at: to, lines } : null);
        setPosition(to);
        return;
      }
      const next = ensureStep(position);
      /*
       * Les veus dels pròxims moviments es preparen mentre sonen aquestes.
       * Al resum la preparació segueix el guió en segon pla.
       */
      if (!plan) {
        for (let ahead = 0; ahead < LOOKAHEAD; ahead++) {
          const coming = ahead === 0 ? next : ensureStep(position + ahead);
          if (!coming) break;
          for (const line of coming.comment.lines) {
            if (!line.quiet) announcer.current?.prepare(line.text, line.speaker);
          }
          const offer = offerLineAt(position + ahead);
          if (offer) announcer.current?.prepare(offer.text, offer.speaker);
        }
      }
      await say(arrival);
      if (cancelled) return;
      // També hi ha conversa entre dos moments consecutius: no encadenem reptes sense context.
      if (plan && next && shown.has(position) && jump?.at !== position) {
        await say(transitionLines(plan.states, position, position, context.focusId ?? '', plan.highlights.errors.has(position) && !repeatedAt(position)));
        if (cancelled) return;
      }
      if (current?.move.type === 'play') {
        const left = turnTiming('jugada').holdPlay - (Date.now() - shownAt);
        if (left > 0) await wait(left);
      }
      if (cancelled) return;
      if (!next) {
        setPlaying(false);
        return;
      }
      // La presentació de la partida, abans del primer moviment.
      await say(linesAt(next, 'abans'));
      if (cancelled) return;
      /*
       * Un jeroglífic: el jugador robarà havent-hi una jugada que val la pena.
       * La TV s'atura, en Grau ho anuncia i al mig de la pantalla es pregunta
       * si es vol fer. Si no (o passat el temps), seguim; si sí, l'espectador
       * el fa i en Grau diu si l'ha resolt.
       */
      const miss = shouldOffer(position);
      if (miss) {
        const ask = offerLineAt(position)!;
        const player = next.before.players[next.before.currentPlayer];
        const reply: { yes: boolean | null } = { yes: null };
        answer.current = (choice) => {
          reply.yes = choice;
          announcer.current?.cancel(); // es pot respondre sense esperar que acabi de parlar
        };
        setPhase({ kind: 'jeroglific', left: OFFER_SECONDS, ask });
        setCaption({ lines: [ask], speaking: 0 });
        if (voice !== 'cap') {
          const announcement = announcer.current?.speak(ask.text, ask.speaker);
          preparePuzzleResult(announcer.current, 'jeroglific');
          await announcement;
        }
        for (let tenths = OFFER_SECONDS * 4; tenths > 0 && !cancelled && reply.yes === null; tenths--) {
          setPhase({ kind: 'jeroglific', left: Math.ceil(tenths / 4), ask });
          await wait(250);
        }
        answer.current = null;
        if (cancelled) return;
        setPhase({ kind: 'cap' });
        if (reply.yes) {
          const { outcome, hints } = await new Promise<{ outcome: PuzzleOutcome; hints: number }>((finish) => {
            finishPuzzle.current = finish;
            setPuzzle({ miss, playerId: player.id, name: player.name, turn: position + 1 });
          });
          finishPuzzle.current = null;
          setPuzzle(null);
          if (cancelled) return;
          // Les estrelles: en Grau les diu, i celebra el rècord de ratxa; l'Èlia, les insígnies.
          const stars = puzzleDone.current(outcome, hints);
          await say([
            verdictLine(outcome),
            starsLine(stars.earned),
            ...(stars.newRecord ? [recordLine(stars.state.streak, position)] : []),
            ...(stars.badge !== null ? [badgeLine(stars.badge, position)] : []),
          ]);
        } else {
          await say([declineLine(position)]);
        }
        if (cancelled) return;
      }
      // Al resum, abans d'una jugada que se t'ha escapat: ho veus?
      if (plan && plan.highlights.errors.has(position) && !miss && !repeatedAt(position) && errorKind(next) === 'repte') {
        const ask = challengeLine(displayName(next.before.players[next.before.currentPlayer].name), position);
        const solution = next.solution ? movePlan(next.before.board, next.solution.board) : null;
        reveal.current = false;
        setPhase({ kind: 'repte', left: CHALLENGE_SECONDS, ask });
        setCaption({ lines: [ask], speaking: 0 });
        if (voice !== 'cap') {
          const announcement = announcer.current?.speak(ask.text, ask.speaker);
          preparePuzzleResult(announcer.current, 'repte');
          await announcement;
        }
        if (cancelled) return;
        let solved = false;
        if (solution && next.solution) {
          /*
           * Es busca movent les fitxes de debò, amb la pantalla dels
           * jeroglífics: 30 s i una pista (requadres buits on van les fitxes).
           */
          const player = next.before.players[next.before.currentPlayer];
          const challengeMiss: MissedChance = {
            turn: position + 1,
            board: next.before.board,
            rack: player.rack,
            hasOpened: player.hasOpened,
            solution: next.solution.board,
            tilesUsed: solution.fresh.size,
          };
          setPhase({ kind: 'cap' });
          const result = await new Promise<{ solved: boolean; hints: number }>((finish) => {
            finishChallenge.current = finish;
            setChallenge({ miss: challengeMiss, playerId: player.id, name: player.name, turn: position + 1 });
          });
          finishChallenge.current = null;
          setChallenge(null);
          if (cancelled) return;
          solved = result.solved;
          /*
           * Com als jeroglífics, s'apunta sempre (també sense resoldre, amb 0
           * estrelles, que trenca la ratxa): 2 sense la pista, 1 amb.
           */
          const stars = puzzleDone.current(solved ? 'resolt' : 'ensenyat', result.hints, 'repte');
          if (solved) {
            await say([
              challengeSolvedLine(),
              starsLine(stars.earned),
              ...(stars.newRecord ? [recordLine(stars.state.streak, position)] : []),
              ...(stars.badge !== null ? [badgeLine(stars.badge, position)] : []),
            ]);
          }
        } else {
          // Sense la jugada calculada: la pausa de sempre, per buscar-la amb la vista.
          for (let tenths = CHALLENGE_SECONDS * 4; tenths > 0 && !cancelled && !reveal.current; tenths--) {
            setPhase({ kind: 'repte', left: Math.ceil(tenths / 4), ask });
            await wait(250);
          }
          reveal.current = false;
        }
        if (cancelled) return;
        /*
         * La solució, ben visible: en Grau l'explica mentre la taula la fa
         * grup a grup, amb les fitxes ampliades que es mouen (com una jugada).
         * Fins que no s'acaba, no es passa al que va fer el jugador.
         */
        if (solution && next.solution && !solved) {
          const line =
            solutionLineAt(position) ??
            solutionLine(displayName(next.before.players[next.before.currentPlayer].name), next.solution.text, position);
          const pace = moveTiming(solution.frames);
          const timing = turnTiming('jugada');
          const show = async () => {
            setPhase({ kind: 'prepara', ids: solution.fresh });
            await wait(timing.prepare);
            const moved = new Set<string>();
            for (const frame of solution.frames) {
              if (cancelled) return;
              for (const tile of frame.tiles) moved.add(tile.id);
              setPhase({
                kind: 'revela',
                frame,
                ids: solution.fresh,
                moved: new Set(moved),
                fresh: new Set(frame.fromRack.map((tile) => tile.id)),
                solution: true,
              });
              await wait(frame.kind === 'aixeca' ? pace.lift : frame.kind === 'mou' ? pace.move : pace.complete);
            }
            if (!cancelled) await wait(timing.holdPlay);
          };
          await Promise.all([show(), say([line, starsLine(0)])]);
          if (cancelled) return;
          setPhase({ kind: 'cap' });
          setCaption(null);
          await wait(600);
          if (cancelled) return;
        }
      }
      /*
       * El moviment i la narració de l'Èlia van alhora: mentre el jugador
       * ordena el faristol o baixa les fitxes, es diu què fa. Si la frase és
       * més llarga que l'animació, la taula s'espera amb la jugada a la vista.
       */
      const animate = async () => {
        if (next.move.type === 'draw') {
          const timing = turnTiming(next.comment.error ? 'oblidada' : 'sense-jugada');
          setPhase({ kind: 'ordena', by: 'numero', missed: new Set() });
          await wait(timing.sortNumbers);
          if (cancelled) return;
          setPhase({ kind: 'ordena', by: 'color', missed: new Set(next.comment.error && !repeatedAt(position) ? next.comment.missed : []) });
          await wait(timing.sortColors);
        } else {
          const timing = turnTiming('jugada');
          /*
           * Grup a grup: cada fitxa de la taula que canvia de grup s'amplia al
           * seu lloc, viatja al grup nou i s'hi queda ampliada fins que el grup
           * es completa amb les fitxes del faristol (vegeu `movePlan`).
           */
          const plan = movePlan(next.before.board, next.after.board);
          const pace = moveTiming(plan.frames);
          setPhase({ kind: 'prepara', ids: plan.fresh });
          await wait(timing.prepare);
          // El marc daurat, només a les fitxes que ja s'han aixecat (no les que esperen).
          const moved = new Set<string>();
          for (const frame of plan.frames) {
            if (cancelled) return;
            for (const tile of frame.tiles) moved.add(tile.id);
            setPhase({
              kind: 'revela',
              frame,
              ids: plan.fresh,
              moved: new Set(moved),
              fresh: new Set(frame.fromRack.map((tile) => tile.id)),
            });
            await wait(frame.kind === 'aixeca' ? pace.lift : frame.kind === 'mou' ? pace.move : pace.complete);
          }
        }
      };
      await Promise.all([animate(), say(linesAt(next, 'durant'))]);
      if (cancelled) return;
      setPhase({ kind: 'cap' });
      setJump(null);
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
      answer.current = null;
      finishPuzzle.current?.({ outcome: 'abandonat', hints: 0 });
      finishChallenge.current?.({ solved: false, hints: 0 });
      finishChallenge.current = null;
      setChallenge(null);
      finishPuzzle.current = null;
      setPuzzle(null);
      announcer.current?.cancel();
      setPhase({ kind: 'cap' });
    };
  }, [playing, position, current, ensureStep, voice, state, plan, shown, jump, source, shouldOffer, offerLineAt, solutionLineAt, repeatedAt, commentsAt, context.focusId]);

  /*
   * La música de fons: el piano de cua de tots els jocs (`piano/motor.ts`),
   * amb l'estil de la Remigi TV per a l'edat triada a la configuració (poques
   * notes i dinàmica suau). Una peça nova per a cada retransmissió, sense fi,
   * a un volum més baix que als jocs perquè les veus es sentin.
   */
  usePianoMusic('tv', { volume: Math.round(musicPrefs.volume * TV_MUSIC_SHARE) });

  useEffect(
    () => () => {
      announcer.current?.dispose?.();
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
    setCaption(null);
    setJump(null);
    announcer.current?.cancel();
    const index = Math.max(0, target);
    // Endavant, es calcula fins on es demana (o fins al final de la partida).
    while (steps.current.length < index && ensureStep(steps.current.length)) {
      /* calculant */
    }
    setPosition(Math.min(index, steps.current.length));
  }

  /* Al resum, els botons van de moment en moment; a la partida sencera, de moviment en moviment. */
  const nextStop = plan ? stops.find((stop) => stop > position) ?? position + 1 : position + 1;
  const previousStop = plan ? [...stops].reverse().find((stop) => stop < position) ?? 0 : position - 1;
  const momentNumber = stops.filter((stop) => stop <= position).length;
  const focusPlayer = source.kind === 'arxiu' ? focusOf(source.recording) : undefined;
  const forgottenMoments = plan ? [...plan.highlights.errors] : [];

  /** Els jeroglífics de la partida: les jugades oblidades del jugador, sobre el mateix tauler. */
  function openQuiz() {
    if (!plan || !focusPlayer) return;
    const index = plan.states[0].players.findIndex((player) => player.id === focusPlayer.id);
    const misses = (source.kind === 'arxiu' ? source.entry.moments ?? [] : [])
      .filter((moment) => moment.k === 'o')
      .flatMap((moment) => {
        const before = plan.states[moment.i];
        return before ? detectMissedChances(before, index) : [];
      });
    if (misses.length === 0) {
      setQuizNotice('Les jugades que se t’han escapat eren d’una sola fitxa o jugades curtes: no fan jeroglífic.');
      return;
    }
    setQuiz(misses);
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
      const onBoard = new Set(phase.frame.board.flat().map((tile) => tile.id));
      return sortedRack(rack.filter((tile) => !onBoard.has(tile.id)));
    }
    return sortedRack(rack);
  };
  const turnSelected = (id: string) => (phase.kind === 'prepara' || phase.kind === 'revela') && phase.ids.has(id);
  const turnMissed = (id: string) =>
    phase.kind === 'ordena' && phase.missed.has(id);
  const board = phase.kind === 'revela' ? phase.frame.board : state.board;
  const boardHighlighted = phase.kind === 'revela' ? phase.fresh : highlighted;
  const boardLifted = phase.kind === 'revela' ? phase.frame.lifted : undefined;
  /*
   * Els marcs d'origen, com al repàs: turquesa per a les fitxes que baixen del
   * faristol i daurat per a les que ja eren a la taula i canvien de grup. Es
   * queden també amb la jugada feta, mentre se'n parla.
   */
  const lastMoved = useMemo(
    () => (current?.move.type === 'play' ? movePlan(current.before.board, current.after.board).relocatedInAfter : new Set<string>()),
    [current],
  );
  const boardMarks = useMemo(() => {
    const [played, moved] =
      phase.kind === 'revela'
        ? [phase.ids, phase.moved]
        : phase.kind === 'cap'
          ? [highlighted, lastMoved]
          : [null, null];
    if (!played || !moved) return undefined;
    return new Map<string, 'played' | 'moved'>([
      ...[...played].map((id) => [id, 'played'] as const),
      ...[...moved].map((id) => [id, 'moved'] as const),
    ]);
  }, [phase, highlighted, lastMoved]);
  const taula = useRef<HTMLDivElement>(null);
  useTileFlight(taula, board, phase.kind === 'revela');
  const turnName = turnPlayer ? displayName(turnPlayer.name) : '';
  const status =
    phase.kind === 'jeroglific'
      ? `Jeroglífic! ${turnName} robarà, però hi havia jugada.`
      : phase.kind === 'repte'
      ? `Ho veus, ${turnName}? Busca la jugada: ${phase.left} s`
      : phase.kind === 'revela' && phase.solution
      ? `La solució · ${revealStatus(turnName, phase.frame)}`
      : phase.kind === 'ordena'
      ? phase.by === 'numero'
        ? `${turnName} ordena el faristol per números…`
        : phase.missed.size > 0
          ? `${turnName} ho mira per colors… i hi havia jugada!`
          : `${turnName} ho mira per colors… no hi ha cap jugada.`
      : phase.kind === 'prepara'
        ? `${turnName} prepara la jugada: ${phase.ids.size} ${phase.ids.size === 1 ? 'fitxa' : 'fitxes'}…`
        : phase.kind === 'revela'
          ? revealStatus(turnName, phase.frame)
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

  const lines =
    caption?.lines ??
    (plan && position === 0 ? plan.intro : jump && jump.at === position ? jump.lines : current?.comment.lines ?? []);
  const speaking = caption?.speaking ?? null;
  useEffect(() => {
    const box = subtitles.current;
    const line = box?.querySelector<HTMLElement>('.tv-parla');
    if (!box || !line) return;
    // La caixa és `position: absolute`: és l'offsetParent de la frase.
    const top = line.offsetTop;
    if (top < box.scrollTop || top + line.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - 8);
    }
  }, [speaking, lines, showText]);

  if (puzzle) {
    const yours = focusPlayer?.id === puzzle.playerId;
    return (
      <QuizScreen
        key={puzzle.turn}
        misses={[puzzle.miss]}
        playerName={puzzle.name}
        heading={
          yours
            ? `al moviment ${puzzle.turn} vas robar`
            : `al moviment ${puzzle.turn} ${displayName(puzzle.name)} va robar`
        }
        rackLabel={yours ? 'El teu faristol' : `Faristol de ${displayName(puzzle.name)}`}
        closeLabel="Torna a la Remigi TV"
        onClose={() => finishPuzzleResult('abandonat', 0)}
        onResult={finishPuzzleResult}
        starMode
      />
    );
  }

  if (challenge) {
    const yours = focusPlayer?.id === challenge.playerId;
    return (
      <QuizScreen
        key={`repte-${challenge.turn}`}
        misses={[challenge.miss]}
        playerName={challenge.name}
        heading={
          yours
            ? `al moviment ${challenge.turn} hi havia una jugada millor`
            : `al moviment ${challenge.turn} ${displayName(challenge.name)} tenia una jugada millor`
        }
        rackLabel={yours ? 'El teu faristol' : `Faristol de ${displayName(challenge.name)}`}
        closeLabel="Torna a la Remigi TV"
        onClose={() => finishChallengeResult('abandonat', 0)}
        onResult={finishChallengeResult}
        challenge={{ seconds: CHALLENGE_SECONDS }}
      />
    );
  }

  if (quiz) {
    return (
      <QuizScreen
        misses={quiz}
        playerName={focusPlayer?.name ?? 'Tu'}
        closeLabel="Torna a la Remigi TV"
        onClose={() => setQuiz(null)}
        rackSorting
      />
    );
  }

  const voiceTotal = preparing?.total ?? 0;
  const voiceThreshold = Math.min(SUMMARY_START_VOICES, voiceTotal);
  const voiceReady = preparing !== null && voiceThreshold > 0 && preparing.done >= voiceThreshold;
  const summaryReady = preparing !== null && preparing.done === preparing.total;

  return (
    <section className="tv" aria-label="Remigi TV">
      <header className="tv-cap">
        <span className={live ? 'tv-insignia tv-directe' : 'tv-insignia'}>
          {live ? '● EN DIRECTE' : plan ? 'RESUM' : 'REPETICIÓ'}
        </span>
        <strong className="tv-titol">Remigi TV</strong>
        <span className="tv-dades muted small">
          {plan ? `Moment ${momentNumber} de ${stops.length}` : `Moviment ${position}`} · {state.bag.length} al sac
        </span>
        <button type="button" className="secondary" onClick={onExit}>
          Surt
        </button>
      </header>

      {voice === 'matxa' && (toti || totiFailed) && (
        <div className="tv-toti-status small">
          {totiFailed ? 'En Toti no està disponible. Continua en Grau de Matxa.' :
            <>{totiStatus || 'Èlia i Toti · Veus sintètiques'}{' '}
              <button type="button" className="secondary" onClick={()=>{
                announcer.current?.useGrau?.();
                setToti(false);
                selectToti(false);
              }}>Torna a en Grau</button>
            </>}
        </div>
      )}
      {preparing && (
        <div className="tv-preparant" role="status">
          <p>
            <strong>{summaryReady ? 'Tot a punt.' : 'Preparant el resum…'}</strong>{' '}
            {preparing.total === null
              ? 'Analitzant els moments de la partida.'
              : voiceTotal > 0 && `Frases seguides a punt: ${preparing.done} de ${voiceTotal}.`}
            {preparing.leftS !== undefined && (
              <> Falten uns {preparing.leftS >= 60 ? `${Math.round(preparing.leftS / 60)} min` : `${preparing.leftS} s`}.</>
            )}
          </p>
          {voiceTotal > 0 && (
            <>
              <div className={voiceReady ? 'tv-progres-veus a-punt' : 'tv-progres-veus'}>
                <progress max={voiceTotal} value={preparing.done} aria-label="Frases seguides preparades" aria-describedby="tv-llindar-veus" />
                <span className="tv-llindar-veus" style={{ left: `${100 * voiceThreshold / voiceTotal}%` }} aria-hidden="true" />
              </div>
              <p id="tv-llindar-veus" className="muted small">
                {voiceReady ? 'Ja és un bon moment per començar.' : `Es recomana començar a partir de ${voiceThreshold} frases seguides.`}
              </p>
            </>
          )}
          <button type="button" className={voiceReady ? 'amb-icona tv-comenca-a-punt' : 'amb-icona'} onClick={startNow}>
            <PlayIcon />
            Comença
          </button>
        </div>
      )}

      {/* La franja d'estat sempre hi és (buida, si cal): així la taula no es mou. */}
      {!preparing && (
        <p className={phase.kind === 'repte' ? 'tv-estat tv-repte' : status ? 'tv-estat' : 'tv-estat tv-estat-buit'} role="status">
          <span className="tv-estat-text">{status}</span>
          {phase.kind === 'repte' && (
            <button type="button" className="secondary tv-mostra" onClick={() => (reveal.current = true)}>
              Mostra-ho
            </button>
          )}
        </p>
      )}

      {phase.kind === 'jeroglific' && (
        <div className="tv-jeroglific" role="dialog" aria-modal="false" aria-labelledby="tv-jeroglific-titol">
          <div className="tv-jeroglific-caixa">
            <h3 id="tv-jeroglific-titol">
              <span aria-hidden="true">🧩</span> Jeroglífic!
            </h3>
            <p>{phase.ask.text}</p>
            <div className="row">
              <button type="button" onClick={() => answer.current?.(true)}>
                Sí, el vull fer
              </button>
              <button type="button" className="secondary" onClick={() => answer.current?.(false)}>
                No, segueix
              </button>
            </div>
            <p className="small">★★★ sense pistes, ★★☆ amb una i ★☆☆ amb les dues.</p>
            <p className="muted small">La retransmissió continua sola en {phase.left} s.</p>
          </div>
        </div>
      )}

      {plan && finished && position === steps.current.length && !playing && (
        <div className="tv-final-resum">
          <p>
            <span aria-hidden="true">🎯</span> Precisió de {displayName(focusPlayer?.name ?? '')}:{' '}
            <strong>{plan.accuracy.accuracy}%</strong>
            <span className="muted small">
              {' '}
              · {plan.accuracy.errors} {plan.accuracy.errors === 1 ? 'errada' : 'errades'} en {plan.accuracy.decisions}{' '}
              {plan.accuracy.decisions === 1 ? 'torn amb jugada' : 'torns amb jugada'}
            </span>
          </p>
          <div className="row">
            {forgottenMoments.length > 0 && (

              <button type="button" onClick={openQuiz}>
                Fes els jeroglífics d’aquesta partida
              </button>
            )}
          </div>
          {quizNotice && <p className="muted small">{quizNotice}</p>}
        </div>
      )}

      <div className="tv-escena">
        <div className="tv-costat tv-esquerra">{state.players.slice(0, half).map((p, i) => playerCard(p, i))}</div>
        <div className="tv-centre">
          <div className="tv-taula" ref={taula}>
            <BoardView board={board} highlighted={boardHighlighted} lifted={boardLifted} marks={boardMarks} />
            {finalStars !== null && (
              <div className="tv-estrelles-final" role="status">
                <div className="quiz-encert-estrelles">
                  <div className="tv-estrelles-final-xifra">
                    <span className="tv-estrelles-final-num">{finalStars}</span>
                    <span className="quiz-encert-estrella plena" aria-hidden="true">
                      ★
                    </span>
                  </div>
                  <p>
                    {finalStars === 1 ? 'estrella' : 'estrelles'} en aquesta revisió
                  </p>
                </div>
              </div>
            )}
            {/*
              * Els comentaris es fan de paraula; el text, només per a qui el vulgui
              * («CC»), a sobre de la part de baix de la taula, com uns subtítols:
              * no ocupa lloc, així la taula no es mou segons el que s'hi diu.
              */}
            {showText && (
              <div className="tv-subtitols" aria-label="Text de les veus" ref={subtitles}>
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
                        <span className="tv-locutor">{toti && line.speaker === 'grau' ? 'Toti' : SPEAKER_NAMES[line.speaker]}</span> {line.text}
                      </p>
                    ))
                  )}
                  {current?.comment.error && missed.size > 0 && (
                    <p className="muted small tv-nota">Les fitxes marcades al faristol són les que es podien baixar.</p>
                  )}
                </div>
                {voice === 'matxa' && (
                  <p className="muted small tv-avis-veu">
                    {toti ? 'En Toti és una veu sintètica local. Els comentaris de l’Èlia s’envien a Matxa (BSC · projecte Aina).' :
                      'Les veus Matxa (BSC · projecte Aina) es generen en línia: el text dels comentaris s’envia al seu servidor.'}
                  </p>
                )}
              </div>
            )}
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
          onClick={() => goTo(previousStop)}
          aria-label={plan ? 'Moment anterior' : 'Moviment anterior'}
          title={plan ? 'Moment anterior' : 'Moviment anterior'}
        >
          <StepBackIcon />
        </button>
        <button
          type="button"
          onClick={() => {
            setStopped('');
            if (!started.current) {
              startNow();
              return;
            }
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
          onClick={() => goTo(nextStop)}
          aria-label={plan ? 'Moment següent' : 'Moviment següent'}
          title={plan ? 'Moment següent' : 'Moviment següent'}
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
        <SoundToggle kind="music" on={musicPrefs.on} onToggle={() => setMusicPrefs({ ...musicPrefs, on: !musicPrefs.on })} className="secondary" />
        <button
          type="button"
          className="secondary tv-boto-text"
          aria-pressed={showText}
          aria-label="Text de les veus"
          title={showText ? 'Amaga el text de les veus' : 'Mostra el text de les veus'}
          onClick={toggleText}
        >
          <span aria-hidden="true">CC</span>
        </button>
        {waitingVoice && voice === 'matxa' && (
          <span className="muted small tv-espera" role="status">
            Esperant la veu de Matxa…
          </span>
        )}
      </div>

    </section>
  );
}
