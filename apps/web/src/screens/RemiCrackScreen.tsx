import { useCallback, useEffect, useRef, useState } from 'react';
import { ColorShape } from '../components/TileView';
import { holdUpdates } from '../pwa/updates';
import {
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

interface Props {
  onHome(): void;
}

type Phase = 'ready' | 'paused' | 'playing' | 'animating' | 'won' | 'lost';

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
}

const SWIPE_PX = 18;
/** Retard entre peça i peça quan el raig recorre una línia. */
const CELL_STEP_MS = 45;
/** Retard entre una línia i la següent (els daus en cadena). */
const LINE_STEP_MS = 260;
/** Quant dura l'explosió d'una peça. */
const EXPLODE_MS = 520;
/** Quant triguen a caure les peces noves. */
const FALL_MS = 420;

const key = ({ row, col }: Pos) => `${row},${col}`;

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
    clearing: new Map(),
    lines: [],
    fresh: new Set(),
    hint: null,
    banner: null,
    bonus: 0,
    restored: false,
  };
}

function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  return { ...newGame(progress), ...saved, phase: 'paused', restored: true };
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

/** Una fitxa del Remigi amb el fons del seu color, el número en blanc i el símbol a la cantonada. */
function PieceView({ piece }: { piece: Piece }) {
  if (piece.kind === 'die') {
    const on: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    return (
      <span className="rc-dau" data-cara={piece.face}>
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} className={on[piece.face]!.includes(i) ? 'on' : undefined} />
        ))}
      </span>
    );
  }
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

function Dada({ label: name, value, wide }: { label: string; value: string | number; wide?: boolean }) {
  return (
    <div className={wide ? 'rc-dada rc-dada-ampla' : 'rc-dada'}>
      <span>{name}</span>
      <strong>{typeof value === 'number' ? value.toLocaleString('ca') : value}</strong>
    </div>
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
    clearGame();
    const next = afterLevel(readProgress(), won, c.score);
    saveProgress(next);
    setProgress(next);
  }, []);

  /**
   * Fa la jugada i l'anima a poc a poc: el raig recorre cada línia que
   * s'esborra, les peces esclaten una rere l'altra i les noves cauen.
   */
  const play = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      if (c.phase !== 'playing') return;
      const kind = moveKind(c.grid, a, b);
      if (kind === 'invalid') {
        c.selected = null;
        render();
        return;
      }
      // Ajuda discreta: a mitja partida, si vas per sota del ritme, les peces noves encaixen una mica més.
      const used = c.moves - c.movesLeft;
      if (used >= c.moves / 2 && c.score < ((c.target * used) / c.moves) * 0.8) c.help = Math.min(0.45, c.help + 0.05);
      const result = playMove(c.grid, a, b, c.rng, { help: c.help });
      c.movesLeft -= 1;
      c.selected = null;
      c.hint = null;
      c.phase = 'animating';
      c.grid = kind === 'dice' ? c.grid : swapped(c.grid, a, b);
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
      render();

      const slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      let at = kind === 'dice' ? 0 : 220;
      for (const step of result.steps) {
        const timeline = clearTimeline(step);
        // Les cadenes llargues, una mica més àgils.
        const speed = slow ? (step.chain > 2 ? 0.75 : 1) : 0.3;
        later(() => {
          c.clearing = new Map([...timeline.clearing].map(([k, d]) => [k, d * speed]));
          c.lines = timeline.lines.map((l) => ({ ...l, delay: l.delay * speed }));
          c.banner = `+${step.points.toLocaleString('ca')}${step.chain > 1 ? ` · cadena ×${step.chain}` : ''}${
            step.dice > 0 ? ` · ${step.dice === 1 ? '1 dau' : `${step.dice} daus`}` : ''
          }${step.construction ? ' · creu!' : ''}`;
          render();
        }, at);
        at += timeline.total * speed + 60;
        later(() => {
          const before = new Set(c.grid.flatMap((row) => row.flatMap((p) => (p ? [p.id] : []))));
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
          render();
        }, at);
        at += FALL_MS * (slow ? 1 : 0.3) + 80;
      }
      later(() => {
        c.grid = result.grid;
        c.score = pending.current?.score ?? c.score;
        c.stats = pending.current?.stats ?? c.stats;
        pending.current = null;
        c.fresh = new Set();
        c.banner = null;
        c.phase = 'playing';
        if (c.score >= c.target) finish(true);
        else if (c.movesLeft <= 0) finish(false);
        else persist();
        render();
      }, at);
    },
    [render, finish, persist],
  );

  const start = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    clearGame();
    state.current = { ...newGame(readProgress()), phase: 'playing' };
    render();
  }, [render]);

  const resume = useCallback(() => {
    state.current.phase = 'playing';
    state.current.restored = false;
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
    persist();
    render();
  };

  /* Mentre es juga, una publicació nova no recarrega la pàgina. */
  const inGame = s.phase === 'playing' || s.phase === 'animating' || s.phase === 'paused';
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);

  /* En amagar la pàgina o sortir, es desa la partida; res no queda corrent. */
  useEffect(() => {
    const onHide = () => persist();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      timers.current.forEach(clearTimeout);
      onHide();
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
      render();
    }
  };

  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  const progressPct = Math.min(100, Math.round((s.score / Math.max(1, s.target)) * 100));
  const stars = starsFor(s.score, s.target);
  const levelHints = levelParams(progress.step, progress.fails).hints;
  const used = s.moves - s.movesLeft;
  const perMove = used > 0 ? Math.round(s.score / used) : 0;
  const needed = s.movesLeft > 0 ? Math.max(0, Math.ceil((s.target - s.score) / s.movesLeft)) : 0;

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
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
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
          <div className="rc-dada rc-dada-ampla rc-objectiu">
            <span>
              Punts <strong data-punts={s.score}>{s.score.toLocaleString('ca')}</strong> de{' '}
              {s.target.toLocaleString('ca')}
            </span>
            <span className="remicrack-barra" aria-hidden="true">
              <span style={{ width: `${progressPct}%` }} />
              <i style={{ left: '50%' }} title="★★" />
              <i style={{ left: '75%' }} title="★★★" />
            </span>
            <span className="rc-ritme">
              {perMove.toLocaleString('ca')} per moviment · en calen {needed.toLocaleString('ca')} per moviment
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
                const cls = [
                  'remicrack-cel',
                  sel && 'triada',
                  delay !== undefined && 'esclata',
                  hintKeys.has(k) && 'pista',
                  piece && s.fresh.has(piece.id) && 'nova',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <div
                    key={piece?.id ?? k}
                    className={cls}
                    style={delay !== undefined ? ({ '--retard': `${delay}ms` } as React.CSSProperties) : undefined}
                    data-fila={r}
                    data-col={c}
                    role="gridcell"
                    aria-label={label(piece)}
                    aria-selected={sel}
                  >
                    {piece && <PieceView piece={piece} />}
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
                Fes <strong>{s.target.toLocaleString('ca')} punts</strong> en {s.moves} moviments.
              </p>
              <p className="small">
                Intercanvia dues peces veïnes. Un <strong>trio</strong> (mateix número, colors diferents) o una{' '}
                <strong>escala</strong> (tres seguits del mateix color) esborra tota la fila o la columna. Els{' '}
                <strong>daus</strong> d’aquella línia esclaten i esborren la seva perpendicular. Els daus es mouen
                sempre (la cara puja un número) i fan de qualsevol color; dos daus junts s’emporten tantes fitxes com
                sumen.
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
          {s.phase === 'paused' && (
            <div className="remicrack-capa">
              <h3>Partida desada</h3>
              <p>
                Nivell {progress.level}: {s.score.toLocaleString('ca')} de {s.target.toLocaleString('ca')} punts,{' '}
                {s.movesLeft} moviments.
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
              {s.phase === 'won' && (
                <p className="remicrack-estrelles" aria-label={`${stars} estrelles`}>
                  {'★'.repeat(stars)}
                  <span>{'★'.repeat(3 - stars)}</span>
                </p>
              )}
              <p>
                <strong>{s.score.toLocaleString('ca')}</strong> punts de {s.target.toLocaleString('ca')}
                {s.bonus > 0 && ` (+${s.bonus} pels moviments que sobren)`}.
              </p>
              <p className="small">
                {s.stats.lines} línies · {s.stats.dice} daus · cadena ×{Math.max(1, s.stats.maxChain)} · millor jugada{' '}
                {s.stats.bestMove.toLocaleString('ca')}
              </p>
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
    </section>
  );
}
