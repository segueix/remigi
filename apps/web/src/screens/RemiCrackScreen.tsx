import { useCallback, useEffect, useRef, useState } from 'react';
import { ColorShape } from '../components/TileView';
import { holdUpdates } from '../pwa/updates';
import {
  MAX_NUMBER,
  POINTS,
  SIZE,
  createBoard,
  createRng,
  moveKind,
  playMove,
  scoringMoves,
  starsFor,
  swapped,
  type ClearStep,
  type Grid,
  type Piece,
  type Pos,
  type Rng,
} from '../remicrack/remicrack';
import { afterLevel, levelParams, type Progress } from '../remicrack/dificultat';
import { NO_STATS, clearGame, loadGame, readProgress, saveGame, saveProgress, type GameStats } from '../remicrack/desat';
import { setSoundOn, sfx, soundOn, stopAll } from '../remicrack/so';

interface Props {
  onHome(): void;
}

/**
 * `objectiu`: s'acaba d'arribar a l'objectiu amb moviments de sobres; el
 * jugador tria entre acabar ara (cada moviment que queda suma 100) o
 * continuar per a més estrelles. El nivell només s'acaba sol en gastar tots
 * els moviments.
 */
type Phase = 'ready' | 'paused' | 'playing' | 'animating' | 'objectiu' | 'won' | 'lost';

/** Com es mou una peça en l'intercanvi: cap a on (en caselles) i, si és un dau, quina cara roda. */
interface Motion {
  dx: number;
  dy: number;
  roll?: { from: number; to: number };
  /** Dos daus que xoquen (van fins a mig camí i tornen). */
  clash?: boolean;
}

interface State {
  phase: Phase;
  grid: Grid;
  rng: Rng;
  score: number;
  movesLeft: number;
  moves: number;
  target: number;
  /** L'ajuda de les peces noves en aquesta partida (pot pujar una mica si vas just). */
  help: number;
  hintsLeft: number;
  stats: GameStats;
  selected: Pos | null;
  /** Les peces que es mouen ara (intercanvi), per la casella d'on surten. */
  moving: Map<string, Motion>;
  /** Les dues caselles d'una jugada que no val (tremolen). */
  refused: Set<string>;
  /** El motiu del pas: les caselles del trio o l'escala, que parpellegen abans d'esclatar. */
  motiu: Set<string>;
  /** Les caselles que esclaten, amb el retard de cadascuna (ms): el raig recorre la línia. */
  clearing: Map<string, number>;
  /** Les línies que s'esborren ara (`r3`, `c5`), amb el seu retard. */
  lines: { id: string; delay: number }[];
  /** Les peces que acaben d'entrar per dalt (cauen). */
  fresh: Set<string>;
  /** La pista demanada (fins a la jugada següent). */
  hint: [Pos, Pos] | null;
  /** El que surt sobre el tauler en cada pas: punts, cadena. */
  banner: string | null;
  bonus: number;
  restored: boolean;
  /** Ja s'ha avisat que s'ha arribat a l'objectiu (no es torna a preguntar). */
  announced: boolean;
}

const SWIPE_PX = 18;
/** Quant dura l'intercanvi (i el dau que roda). */
const SWAP_MS = 380;
/** Quant parpelleja el motiu: el primer pas, i els de reacció en cadena. */
const MOTIU_MS = 1000;
const MOTIU_CHAIN_MS = 2000;
/** El ritme del parpelleig (igual que l'animació CSS `remicrack-motiu`). */
const BLINK_MS = 500;
/** Retard entre peça i peça quan el raig recorre una línia. */
const CELL_STEP_MS = 45;
/** Retard entre una línia i la següent (els daus en cadena). */
const LINE_STEP_MS = 260;
/** Quant dura l'explosió d'una peça. */
const EXPLODE_MS = 520;
/** Quant triguen a caure les peces noves. */
const FALL_MS = 420;
/** Els llindars de les estrelles, en vegades l'objectiu (com `starsFor`). */
const STAR_FACTORS = [1, 1.5, 2] as const;

const key = ({ row, col }: Pos) => `${row},${col}`;
const fmt = (n: number) => n.toLocaleString('ca');
const fmtMult = (n: number) => n.toLocaleString('ca', { maximumFractionDigits: 1 });

function newGame(progress: Progress): State {
  const params = levelParams(progress.step, progress.fails);
  const rng = createRng(Math.floor(Math.random() * 2 ** 31));
  return {
    phase: 'ready',
    grid: createBoard(rng, 3),
    rng,
    score: 0,
    movesLeft: params.moves,
    moves: params.moves,
    target: params.target,
    help: params.help,
    hintsLeft: params.hints,
    stats: NO_STATS,
    selected: null,
    moving: new Map(),
    refused: new Set(),
    motiu: new Set(),
    clearing: new Map(),
    lines: [],
    fresh: new Set(),
    hint: null,
    banner: null,
    bonus: 0,
    restored: false,
    announced: false,
  };
}

function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  return { ...newGame(progress), ...saved, phase: 'paused', restored: true, announced: saved.score >= saved.target };
}

/**
 * El retard de cada casella que esclata: les línies, una rere l'altra (primer
 * les de les combinacions, després les dels daus en cadena), i dins de cada
 * línia, peça a peça, com un raig que la recorre.
 */
function clearTimeline(step: ClearStep) {
  const delays = new Map<string, number>();
  const lines = step.lines.map((id, i) => ({ id, delay: i * LINE_STEP_MS }));
  for (const { id, delay } of lines) {
    const index = Number(id.slice(1));
    for (let k = 0; k < SIZE; k++) {
      const pos = id[0] === 'r' ? { row: index, col: k } : { row: k, col: index };
      const d = delay + k * CELL_STEP_MS;
      const prev = delays.get(key(pos));
      if (prev === undefined || d < prev) delays.set(key(pos), d);
    }
  }
  const last = lines.length ? (lines.length - 1) * LINE_STEP_MS + SIZE * CELL_STEP_MS : 0;
  // El que no és de cap línia (la creu de la construcció, els daus junts) esclata al final.
  const clearing = new Map<string, number>();
  for (const p of step.removed) clearing.set(key(p), delays.get(key(p)) ?? last);
  const total = Math.max(0, ...clearing.values()) + EXPLODE_MS;
  return { clearing, lines, total };
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function DieFace({ face, className }: { face: number; className?: string }) {
  return (
    <span className={className ? `rc-dau ${className}` : 'rc-dau'} data-cara={face}>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={PIPS[face]!.includes(i) ? 'on' : undefined} />
      ))}
    </span>
  );
}

/**
 * El dau que roda una casella: un cub amb la cara d'ara al davant i la nova
 * al costat d'on ve, que gira 90° mentre avança, com si rodés per la taula.
 */
function RollingDie({ from, to, dx, dy }: { from: number; to: number; dx: number; dy: number }) {
  const dir = dx > 0 ? 'dreta' : dx < 0 ? 'esquerra' : dy > 0 ? 'avall' : 'amunt';
  return (
    <span className="rc-cub">
      <span className={`rc-cub-cos rc-roda-${dir}`}>
        <DieFace face={from} className="rc-cara-davant" />
        <DieFace face={to} className={`rc-cara-${dir}`} />
      </span>
    </span>
  );
}

/** Una fitxa del Remigi amb el fons del seu color, el número en blanc i el símbol a la cantonada. */
function PieceView({ piece }: { piece: Piece }) {
  if (piece.kind === 'die') return <DieFace face={piece.face} />;
  return (
    <span className={`rc-fitxa rc-${piece.color}`}>
      <span className="rc-num">{piece.value}</span>
      <ColorShape color={piece.color} />
    </span>
  );
}

function label(piece: Piece | null): string {
  if (!piece) return 'Buida';
  if (piece.kind === 'die') return `Dau ${piece.face}`;
  const colors = { red: 'vermell', blue: 'blau', black: 'negre', orange: 'groc' } as const;
  return `${piece.value} ${colors[piece.color]}`;
}

function Dada({ label: name, value }: { label: string; value: string | number }) {
  return (
    <div className="rc-dada">
      <span>{name}</span>
      <strong>{typeof value === 'number' ? fmt(value) : value}</strong>
    </div>
  );
}

/** Les estrelles i els seus llindars, marcant les que ja s'han assolit. */
function Llindars({ score, target }: { score: number; target: number }) {
  return (
    <span className="rc-llindars">
      {STAR_FACTORS.map((f, i) => {
        const value = Math.round(target * f);
        return (
          <span key={f} className={score >= value ? 'assolit' : undefined}>
            {'★'.repeat(i + 1)} {fmt(value)}
          </span>
        );
      })}
    </span>
  );
}

/**
 * RemiCrack: intercanvia dues peces veïnes; un trio o una escala esborra tota
 * la fila o la columna, i els daus que hi ha esclaten la perpendicular. Cal
 * arribar a l'objectiu de punts amb els moviments que hi ha. Regles:
 * `docs/REMICRACK.md`.
 */
export function RemiCrackScreen({ onHome }: Props) {
  const [progress, setProgress] = useState<Progress>(readProgress);
  const state = useRef<State>(initialState(progress));
  const [, setVersion] = useState(0);
  const [sound, setSound] = useState(soundOn);
  const render = useCallback(() => setVersion((v) => v + 1), []);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pointer = useRef<{ pos: Pos; x: number; y: number } | null>(null);
  /** Com quedarà la partida quan acabi l'animació: és el que es desa si es tanca l'app a mig moure. */
  const pending = useRef<{ grid: Grid; score: number; stats: GameStats } | null>(null);
  const s = state.current;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const persist = useCallback(() => {
    const c = state.current;
    if (c.phase === 'ready' || c.phase === 'won' || c.phase === 'lost') return;
    const end = c.phase === 'animating' ? pending.current : null;
    saveGame({
      grid: end?.grid ?? c.grid,
      rng: c.rng,
      score: end?.score ?? c.score,
      movesLeft: c.movesLeft,
      target: c.target,
      moves: c.moves,
      help: c.help,
      hintsLeft: c.hintsLeft,
      stats: end?.stats ?? c.stats,
    });
  }, []);

  /** S'ha acabat el nivell: guanyat (punts per moviments que sobren) o perdut. */
  const finish = useCallback((won: boolean) => {
    const c = state.current;
    c.bonus = won ? c.movesLeft * POINTS.spareMove : 0;
    c.score += c.bonus;
    c.phase = won ? 'won' : 'lost';
    c.selected = null;
    c.hint = null;
    if (won) {
      sfx.bonus(c.movesLeft);
      sfx.win(starsFor(c.score, c.target));
    } else sfx.lose();
    clearGame();
    const next = afterLevel(readProgress(), won, c.score);
    saveProgress(next);
    setProgress(next);
  }, []);

  /** Una jugada que no val: les dues peces tremolen. */
  const refuse = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      c.selected = null;
      c.refused = new Set([key(a), key(b)]);
      sfx.refuse();
      render();
      later(() => {
        c.refused = new Set();
        render();
      }, 360);
    },
    [render],
  );

  /**
   * Fa la jugada i l'anima a poc a poc: l'intercanvi (el dau roda), el motiu
   * de cada pas parpellejant, el raig que recorre cada línia que s'esborra,
   * les peces que esclaten una rere l'altra i les noves que cauen. Cada cosa
   * amb el seu so.
   */
  const play = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      if (c.phase !== 'playing') return;
      const kind = moveKind(c.grid, a, b);
      if (kind === 'invalid') {
        if (c.grid[b.row]?.[b.col]) refuse(a, b);
        else {
          c.selected = null;
          render();
        }
        return;
      }
      // Ajuda discreta: a mitja partida, si vas per sota del ritme, les peces noves encaixen una mica més.
      const used = c.moves - c.movesLeft;
      if (used >= c.moves / 2 && c.score < ((c.target * used) / c.moves) * 0.8) c.help = Math.min(0.45, c.help + 0.05);
      const pa = c.grid[a.row]![a.col]!;
      const pb = c.grid[b.row]![b.col]!;
      const result = playMove(c.grid, a, b, c.rng, { help: c.help });
      c.movesLeft -= 1;
      c.selected = null;
      c.hint = null;
      c.phase = 'animating';
      c.stats = { ...c.stats, bestMove: Math.max(c.stats.bestMove, result.points) };
      pending.current = {
        grid: result.grid,
        score: c.score + result.points,
        stats: result.steps.reduce(
          (st, step) => ({
            ...st,
            lines: st.lines + step.lines.length,
            dice: st.dice + step.dice,
            maxChain: Math.max(st.maxChain, step.chain),
            pieces: st.pieces + step.removed.length,
          }),
          c.stats,
        ),
      };
      persist();

      const slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const pace = slow ? 1 : 0.3;

      // 1. L'intercanvi: les fitxes llisquen; el dau roda i canvia de cara; dos daus xoquen.
      const dx = b.col - a.col;
      const dy = b.row - a.row;
      const next = (p: Piece) => (p.kind === 'die' ? { from: p.face, to: (p.face % MAX_NUMBER) + 1 } : undefined);
      c.moving =
        kind === 'dice'
          ? new Map([
              [key(a), { dx, dy, clash: true }],
              [key(b), { dx: -dx, dy: -dy, clash: true }],
            ])
          : new Map([
              [key(a), { dx, dy, roll: next(pa) }],
              [key(b), { dx: -dx, dy: -dy, roll: next(pb) }],
            ]);
      if (kind === 'dice') sfx.clash();
      else if (pa.kind === 'die' || pb.kind === 'die') sfx.roll();
      else sfx.swap();
      render();

      let at = SWAP_MS * pace;
      later(() => {
        c.moving = new Map();
        if (kind !== 'dice') c.grid = swapped(c.grid, a, b);
        render();
      }, at);
      at += 30;

      for (const step of result.steps) {
        // 2. El motiu: les peces del trio o l'escala parpellegen en blanc (més estona en les reaccions en cadena).
        const motiuMs = step.matched.length ? (step.chain > 1 ? MOTIU_CHAIN_MS : MOTIU_MS) * pace : 0;
        if (motiuMs > 0) {
          later(() => {
            c.motiu = new Set(step.matched.map(key));
            c.banner = step.chain > 1 ? `Reacció en cadena: pas ${step.chain}, punts ×${fmtMult(step.multiplier)}` : null;
            if (step.chain > 1) sfx.chain(step.chain, 0);
            for (let t = 0; t < motiuMs - 50; t += BLINK_MS * pace) sfx.blink(step.chain, t / 1000);
            render();
          }, at);
          at += motiuMs;
        }

        // 3. El raig recorre cada línia i les peces esclaten una rere l'altra (els daus, amb una explosió).
        const timeline = clearTimeline(step);
        // Les cadenes llargues, una mica més àgils.
        const speed = pace * (step.chain > 2 ? 0.8 : 1);
        later(() => {
          c.motiu = new Set();
          c.clearing = new Map([...timeline.clearing].map(([k, d]) => [k, d * speed]));
          c.lines = timeline.lines.map((l) => ({ ...l, delay: l.delay * speed }));
          c.banner = `+${fmt(step.points)}${step.multiplier > 1 ? ` · ×${fmtMult(step.multiplier)}` : ''}${
            step.dice > 0 ? ` · ${step.dice === 1 ? '1 dau' : `${step.dice} daus`}` : ''
          }${step.construction ? ' · creu!' : ''}`;
          for (const l of c.lines) sfx.ray(l.delay / 1000);
          const dice = new Set(step.diceAt.map(key));
          for (const [k, d] of c.clearing) (dice.has(k) ? sfx.boom : sfx.pop)(d / 1000);
          if (step.construction) sfx.cross(0);
          render();
        }, at);
        at += timeline.total * speed + 60;

        // 4. Les peces cauen i els punts se sumen.
        later(() => {
          const before = new Set(c.grid.flatMap((row) => row.flatMap((p) => (p ? [p.id] : []))));
          const starsBefore = starsFor(c.score, c.target);
          c.clearing = new Map();
          c.lines = [];
          c.grid = step.grid;
          c.fresh = new Set(step.grid.flatMap((row) => row.flatMap((p) => (p && !before.has(p.id) ? [p.id] : []))));
          c.score += step.points;
          c.stats = {
            ...c.stats,
            lines: c.stats.lines + step.lines.length,
            dice: c.stats.dice + step.dice,
            maxChain: Math.max(c.stats.maxChain, step.chain),
            pieces: c.stats.pieces + step.removed.length,
          };
          sfx.land((FALL_MS * pace * 0.8) / 1000);
          sfx.score(0);
          const starsNow = starsFor(c.score, c.target);
          if (starsNow > starsBefore) sfx.star(starsNow, 0.15);
          render();
        }, at);
        at += FALL_MS * pace + 80;
      }

      later(() => {
        c.grid = result.grid;
        c.score = pending.current?.score ?? c.score;
        c.stats = pending.current?.stats ?? c.stats;
        pending.current = null;
        c.fresh = new Set();
        c.motiu = new Set();
        c.banner = null;
        c.phase = 'playing';
        if (c.movesLeft <= 0) finish(c.score >= c.target);
        else if (c.score >= c.target && !c.announced) {
          // Objectiu aconseguit amb moviments de sobres: el jugador tria si acaba o continua.
          c.announced = true;
          c.phase = 'objectiu';
          sfx.star(1);
          persist();
        } else persist();
        render();
      }, at);
    },
    [render, finish, persist, refuse],
  );

  const start = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    clearGame();
    state.current = { ...newGame(readProgress()), phase: 'playing' };
    sfx.start();
    render();
  }, [render]);

  /** Acaba el nivell ara: els moviments que queden sumen 100 cadascun. */
  const endNow = useCallback(() => {
    const c = state.current;
    if ((c.phase !== 'playing' && c.phase !== 'objectiu') || c.score < c.target) return;
    finish(true);
    render();
  }, [finish, render]);

  /** Continua jugant després d'arribar a l'objectiu, per buscar més estrelles. */
  const keepPlaying = useCallback(() => {
    state.current.phase = 'playing';
    render();
  }, [render]);

  const resume = useCallback(() => {
    state.current.phase = 'playing';
    state.current.restored = false;
    sfx.start();
    render();
  }, [render]);

  /** Una pista, només si es demana i en queden. */
  const askHint = () => {
    const c = state.current;
    if (c.phase !== 'playing' || c.hint || c.hintsLeft <= 0) return;
    const moves = scoringMoves(c.grid);
    if (!moves.length) return;
    c.hint = moves[Math.floor(Math.random() * moves.length)]!;
    c.hintsLeft -= 1;
    sfx.hint();
    persist();
    render();
  };

  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
    if (!sound) sfx.select();
  };

  /* Mentre es juga, i a la pantalla final, una publicació nova no recarrega la pàgina. */
  const inGame = s.phase !== 'ready';
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);

  /* En amagar la pàgina o sortir, es desa la partida; res no queda corrent ni sonant. */
  useEffect(() => {
    const onHide = () => persist();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      timers.current.forEach(clearTimeout);
      onHide();
      stopAll();
    };
  }, [persist]);

  /* Clic (o toc) per triar i clic a la veïna; o lliscar el dit cap a la veïna. */
  const cellAt = (target: EventTarget | null): Pos | null => {
    const el = (target as HTMLElement | null)?.closest<HTMLElement>('[data-fila]');
    if (!el) return null;
    return { row: Number(el.dataset.fila), col: Number(el.dataset.col) };
  };
  const onPointerDown = (event: React.PointerEvent) => {
    const pos = cellAt(event.target);
    if (!pos || state.current.phase !== 'playing') return;
    pointer.current = { pos, x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const from = pointer.current;
    pointer.current = null;
    const c = state.current;
    if (!from || c.phase !== 'playing') return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_PX) {
      const to =
        Math.abs(dx) > Math.abs(dy)
          ? { row: from.pos.row, col: from.pos.col + Math.sign(dx) }
          : { row: from.pos.row + Math.sign(dy), col: from.pos.col };
      play(from.pos, to);
      return;
    }
    const sel = c.selected;
    if (sel && Math.abs(sel.row - from.pos.row) + Math.abs(sel.col - from.pos.col) === 1) {
      play(sel, from.pos);
    } else {
      c.selected = sel && sel.row === from.pos.row && sel.col === from.pos.col ? null : from.pos;
      if (c.selected) sfx.select();
      render();
    }
  };

  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  const maxScore = s.target * STAR_FACTORS[2];
  const progressPct = Math.min(100, (s.score / Math.max(1, maxScore)) * 100);
  const stars = starsFor(s.score, s.target);
  const levelHints = levelParams(progress.step, progress.fails).hints;
  const used = s.moves - s.movesLeft;
  const perMove = used > 0 ? Math.round(s.score / used) : 0;
  const needed = s.movesLeft > 0 ? Math.max(0, Math.ceil((s.target - s.score) / s.movesLeft)) : 0;

  /* El desglossament del final: d'on surten els punts i què ha faltat per a cada estrella. */
  const playScore = s.score - s.bonus;
  /** Les estrelles que tindries si acabessis ara (amb els moviments que queden). */
  const starsIfEnd = starsFor(s.score + s.movesLeft * POINTS.spareMove, s.target);
  const nextStar = STAR_FACTORS.map((f) => Math.round(s.target * f)).find((v) => s.score < v);

  return (
    <section className="remicrack" data-no-app-swipe>
      {/* El fons: un paisatge difuminat. */}
      <div className="rc-paisatge" aria-hidden="true">
        <span className="rc-sol" />
        <span className="rc-muntanya rc-muntanya-1" />
        <span className="rc-muntanya rc-muntanya-2" />
        <span className="rc-turo rc-turo-1" />
        <span className="rc-turo rc-turo-2" />
      </div>

      <div className="row mode-cap remicrack-cap">
        <h2>RemiCrack</h2>
        <div className="row rc-cap-botons">
          <button
            type="button"
            className="secondary rc-so"
            aria-label="Efectes sonors"
            aria-pressed={sound}
            onClick={toggleSound}
          >
            {sound ? '🔊' : '🔇'}
          </button>
          <button type="button" className="secondary" onClick={onHome}>
            ← Inici
          </button>
        </div>
      </div>

      <div className="rc-cos">
        <div className="rc-info rc-info-dalt" aria-live="polite">
          <div className="rc-files">
            <Dada label="Nivell" value={progress.level} />
            <div className="rc-dada">
              <span>Moviments</span>
              <strong data-moviments={s.movesLeft}>{s.movesLeft}</strong>
            </div>
            <div className="rc-dada">
              <span>Estrelles</span>
              <strong className="rc-estrelles-mini" aria-label={`${stars} estrelles`}>
                {'★'.repeat(stars)}
                <span>{'★'.repeat(3 - stars)}</span>
              </strong>
            </div>
          </div>
          <div className="rc-dada rc-objectiu">
            <span>
              Punts <strong data-punts={s.score}>{fmt(s.score)}</strong> · objectiu {fmt(s.target)}
            </span>
            {/* La barra va fins a les 3 estrelles (el doble de l'objectiu), amb una marca a cada estrella. */}
            <span className="remicrack-barra" aria-hidden="true">
              <span style={{ width: `${progressPct}%` }} />
              {STAR_FACTORS.map((f) => (
                <i key={f} style={{ left: `${(f / STAR_FACTORS[2]) * 100}%` }} />
              ))}
            </span>
            <Llindars score={s.score} target={s.target} />
            <span className="rc-ritme">
              {fmt(perMove)} per moviment · en calen {fmt(needed)} per moviment
            </span>
            <span className="rc-regla">
              {s.score >= s.target
                ? `Objectiu aconseguit. Pots acabar quan vulguis (cada moviment que et queda suma ${POINTS.spareMove}: ara serien +${fmt(s.movesLeft * POINTS.spareMove)}) o continuar per a més estrelles.`
                : `El nivell s’acaba quan gastes els ${s.moves} moviments. Quan arribis a l’objectiu, podràs acabar abans: cada moviment que et quedi sumarà ${POINTS.spareMove}.`}
            </span>
          </div>
        </div>

        <div className="remicrack-embolcall">
          <div
            className="remicrack-tauler"
            role="grid"
            aria-label="Graella de RemiCrack"
            style={{ gridTemplateColumns: `repeat(${SIZE}, var(--rc-cel))` }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (pointer.current = null)}
          >
            {s.grid.map((row, r) =>
              row.map((piece, c) => {
                const k = `${r},${c}`;
                const sel = s.selected?.row === r && s.selected.col === c;
                const delay = s.clearing.get(k);
                const motion = s.moving.get(k);
                const cls = [
                  'remicrack-cel',
                  sel && 'triada',
                  delay !== undefined && 'esclata',
                  hintKeys.has(k) && 'pista',
                  piece && s.fresh.has(piece.id) && 'nova',
                  s.motiu.has(k) && 'motiu',
                  s.refused.has(k) && 'nega',
                  motion && (motion.clash ? 'xoca' : 'mou'),
                ]
                  .filter(Boolean)
                  .join(' ');
                const style = {
                  ...(delay !== undefined ? { '--retard': `${delay}ms` } : {}),
                  ...(motion ? { '--dx': motion.dx, '--dy': motion.dy } : {}),
                } as unknown as React.CSSProperties;
                return (
                  <div
                    key={piece?.id ?? k}
                    className={cls}
                    style={style}
                    data-fila={r}
                    data-col={c}
                    role="gridcell"
                    aria-label={label(piece)}
                    aria-selected={sel}
                  >
                    {piece &&
                      (motion?.roll ? (
                        <RollingDie from={motion.roll.from} to={motion.roll.to} dx={motion.dx} dy={motion.dy} />
                      ) : (
                        <PieceView piece={piece} />
                      ))}
                  </div>
                );
              }),
            )}
            {s.lines.map(({ id, delay }) => {
              const index = Number(id.slice(1));
              const row = id[0] === 'r';
              return (
                <span
                  key={id}
                  className={row ? 'rc-raig rc-raig-fila' : 'rc-raig rc-raig-columna'}
                  style={
                    {
                      '--retard': `${delay}ms`,
                      [row ? 'top' : 'left']: `calc(5px + var(--rc-cel) * ${index})`,
                    } as unknown as React.CSSProperties
                  }
                  aria-hidden="true"
                />
              );
            })}
          </div>
          {s.banner && (
            <div className="remicrack-punts" key={s.banner + s.score}>
              {s.banner}
            </div>
          )}

          {s.phase === 'ready' && (
            <div className="remicrack-capa">
              <h3>Nivell {progress.level}</h3>
              <p>
                Fes <strong>{fmt(s.target)} punts</strong> en {s.moves} moviments.
              </p>
              <p className="small">
                Intercanvia dues peces veïnes. Un <strong>trio</strong> (mateix número, colors diferents) o una{' '}
                <strong>escala</strong> (tres seguits del mateix color) esborra tota la fila o la columna. Els{' '}
                <strong>daus</strong> d’aquella línia esclaten i esborren la seva perpendicular. Els daus es mouen
                sempre (rodant: la cara puja un número) i fan de qualsevol color; dos daus junts s’emporten tantes
                fitxes com sumen.
              </p>
              <p className="small">
                Estrelles: ★ en arribar a l’objectiu, ★★ a {fmt(Math.round(s.target * 1.5))} i ★★★ a{' '}
                {fmt(s.target * 2)}. El nivell s’acaba quan gastes tots els moviments. Quan arribis a l’objectiu,
                podràs triar: acabar abans (cada moviment que et quedi suma {POINTS.spareMove}) o continuar jugant per
                a més estrelles.
              </p>
              <p className="small">
                {levelHints > 0
                  ? `Tens ${levelHints === 1 ? '1 pista' : `${levelHints} pistes`} en aquest nivell.`
                  : 'En aquest nivell no hi ha pistes.'}
              </p>
              <button type="button" onClick={start}>
                Comença
              </button>
            </div>
          )}
          {s.phase === 'objectiu' && (
            <div className="remicrack-capa" role="dialog" aria-label="Objectiu aconseguit">
              <h3>Objectiu aconseguit!</h3>
              <p className="remicrack-estrelles" aria-label={`${starsIfEnd} estrelles si acabes ara`}>
                {'★'.repeat(starsIfEnd)}
                <span>{'★'.repeat(3 - starsIfEnd)}</span>
              </p>
              <p>
                Tens <strong>{fmt(s.score)}</strong> punts i et queden <strong>{s.movesLeft}</strong>{' '}
                {s.movesLeft === 1 ? 'moviment' : 'moviments'}. Tria:
              </p>
              <ul className="rc-opcions">
                <li>
                  <strong>Acaba ara</strong>: cada moviment que queda suma {POINTS.spareMove} → {fmt(s.score)} +{' '}
                  {fmt(s.movesLeft * POINTS.spareMove)} = <strong>{fmt(s.score + s.movesLeft * POINTS.spareMove)}</strong>{' '}
                  punts.
                </li>
                <li>
                  <strong>Continua</strong>: juga els moviments que queden per arribar a ★★ ({fmt(Math.round(s.target * 1.5))}) o
                  ★★★ ({fmt(s.target * 2)}). Pots acabar quan vulguis amb «Acaba el nivell»; els moviments que no
                  facis sumaran {POINTS.spareMove} cadascun.
                </li>
              </ul>
              <div className="row remicrack-capa-botons">
                <button type="button" onClick={endNow}>
                  Acaba ara
                </button>
                <button type="button" className="secondary" onClick={keepPlaying}>
                  Continua jugant
                </button>
              </div>
            </div>
          )}
          {s.phase === 'paused' && (
            <div className="remicrack-capa">
              <h3>Partida desada</h3>
              <p>
                Nivell {progress.level}: {fmt(s.score)} de {fmt(s.target)} punts, {s.movesLeft} moviments.
              </p>
              <div className="row remicrack-capa-botons">
                <button type="button" onClick={resume}>
                  Continua
                </button>
                <button type="button" className="secondary" onClick={start}>
                  Torna a començar
                </button>
              </div>
            </div>
          )}
          {(s.phase === 'won' || s.phase === 'lost') && (
            <div className="remicrack-capa" role="dialog" aria-label={s.phase === 'won' ? 'Nivell superat' : 'Nivell no superat'}>
              <h3>{s.phase === 'won' ? 'Nivell superat!' : 'Gairebé!'}</h3>
              <p className="small">
                {s.phase === 'lost'
                  ? `S’han acabat els ${s.moves} moviments i t’han faltat ${fmt(s.target - s.score)} punts per a l’objectiu.`
                  : s.movesLeft > 0
                    ? `Has acabat amb ${s.movesLeft} ${s.movesLeft === 1 ? 'moviment' : 'moviments'} de sobres.`
                    : `Has fet servir els ${s.moves} moviments.`}
              </p>
              {s.phase === 'won' && (
                <p className="remicrack-estrelles" aria-label={`${stars} estrelles`}>
                  {'★'.repeat(stars)}
                  <span>{'★'.repeat(3 - stars)}</span>
                </p>
              )}
              <table className="rc-desglossament">
                <tbody>
                  <tr>
                    <th scope="row">Punts de les jugades</th>
                    <td>{fmt(playScore)}</td>
                  </tr>
                  {s.phase === 'won' && s.bonus > 0 && (
                    <tr>
                      <th scope="row">
                        {s.movesLeft} {s.movesLeft === 1 ? 'moviment sobrant' : 'moviments sobrants'} × {POINTS.spareMove}
                      </th>
                      <td>+{fmt(s.bonus)}</td>
                    </tr>
                  )}
                  <tr className="rc-total">
                    <th scope="row">Total</th>
                    <td>{fmt(s.score)}</td>
                  </tr>
                </tbody>
              </table>
              <ul className="rc-estrelles-llista">
                {STAR_FACTORS.map((f, i) => {
                  const value = Math.round(s.target * f);
                  const ok = s.score >= value;
                  return (
                    <li key={f} className={ok ? 'assolit' : undefined}>
                      <span>{'★'.repeat(i + 1)}</span> {fmt(value)} —{' '}
                      {ok ? 'aconseguida' : `en falten ${fmt(value - s.score)}`}
                    </li>
                  );
                })}
              </ul>
              {s.phase === 'won' && nextStar !== undefined && (
                <p className="small">
                  Per a la següent en calien {fmt(nextStar - s.score)} més: després de l’objectiu, continua jugant i
                  busca cadenes, daus que esclatin i creus (cada pas de cadena multiplica més).
                </p>
              )}
              <p className="small">
                {s.phase === 'won' ? 'El següent nivell serà una mica més difícil.' : 'El tornaràs a provar una mica més fàcil.'}
              </p>
              <div className="row remicrack-capa-botons">
                <button type="button" onClick={start}>
                  {s.phase === 'won' ? `Nivell ${progress.level}` : 'Torna-hi'}
                </button>
                <button type="button" className="secondary" onClick={onHome}>
                  Inici
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rc-info rc-info-baix">
          <div className="rc-files rc-estadistiques">
            <Dada label="Línies" value={s.stats.lines} />
            <Dada label="Daus esclatats" value={s.stats.dice} />
            <Dada label="Cadena màx." value={`×${Math.max(1, s.stats.maxChain)}`} />
            <Dada label="Millor jugada" value={s.stats.bestMove} />
            <Dada label="Peces" value={s.stats.pieces} />
            <Dada label="Rècord" value={Math.max(progress.best, s.score)} />
          </div>
          <div className="rc-botons-baix">
            {s.score >= s.target && (s.phase === 'playing' || s.phase === 'animating') && (
              <button type="button" className="rc-acaba" onClick={endNow} disabled={s.phase !== 'playing'}>
                Acaba el nivell (+{fmt(s.movesLeft * POINTS.spareMove)})
              </button>
            )}
            <button
              type="button"
              className="secondary rc-pista"
              onClick={askHint}
              disabled={s.phase !== 'playing' || s.hintsLeft <= 0 || s.hint !== null}
            >
              {levelHints === 0
                ? 'Sense pistes en aquest nivell'
                : s.hintsLeft > 0
                  ? `Pista (${s.hintsLeft === 1 ? 'en queda 1' : `en queden ${s.hintsLeft}`})`
                  : 'No queden pistes'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
