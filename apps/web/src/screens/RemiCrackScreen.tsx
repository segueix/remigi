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
  type Grid,
  type Piece,
  type Pos,
  type Rng,
} from '../remicrack/remicrack';
import { afterLevel, levelParams, type Progress } from '../remicrack/dificultat';
import { clearGame, loadGame, readProgress, saveGame, saveProgress } from '../remicrack/desat';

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
  selected: Pos | null;
  /** Les caselles que estan esclatant. */
  clearing: Set<string>;
  /** Una jugada possible, per ensenyar-la si es triga a jugar. */
  hint: [Pos, Pos] | null;
  /** Els punts de l'última jugada, que surten un moment. */
  lastPoints: number;
  /** Punts per moviments que sobren en passar el nivell. */
  bonus: number;
  restored: boolean;
}

/** Quant es veuen les peces que esclaten abans de treure-les. */
const CLEAR_MS = 320;
const SWIPE_PX = 18;
/** Segons sense jugar abans d'ensenyar una jugada. */
const HINT_MS = 5000;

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
    selected: null,
    clearing: new Set(),
    hint: null,
    lastPoints: 0,
    bonus: 0,
    restored: false,
  };
}

function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  return { ...newGame(progress), ...saved, phase: 'paused', restored: true };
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
  const s = state.current;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const persist = useCallback(() => {
    const c = state.current;
    if (c.phase === 'ready' || c.phase === 'won' || c.phase === 'lost') return;
    saveGame({ grid: c.grid, rng: c.rng, score: c.score, movesLeft: c.movesLeft, target: c.target, moves: c.moves, help: c.help });
  }, []);

  /** S'ha acabat el nivell: guanyat (punts per moviments que sobren) o perdut. */
  const finish = useCallback(
    (won: boolean) => {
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
    },
    [],
  );

  /** Fa la jugada i l'anima pas a pas: el que esclata s'il·lumina i després cau. */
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
      if (used >= c.moves / 2 && c.score < (c.target * used) / c.moves * 0.8) c.help = Math.min(0.45, c.help + 0.05);
      const result = playMove(c.grid, a, b, c.rng, { help: c.help });
      c.movesLeft -= 1;
      c.selected = null;
      c.hint = null;
      c.lastPoints = result.points;
      c.phase = 'animating';
      c.grid = kind === 'dice' ? c.grid : swapped(c.grid, a, b);
      render();
      let delay = kind === 'dice' ? 0 : 160;
      for (const step of result.steps) {
        later(() => {
          c.clearing = new Set(step.removed.map(key));
          render();
        }, delay);
        delay += CLEAR_MS;
        later(() => {
          c.clearing = new Set();
          c.grid = step.grid;
          c.score += step.points;
          render();
        }, delay);
        delay += 140;
      }
      later(() => {
        c.grid = result.grid;
        c.phase = 'playing';
        if (c.score >= c.target) finish(true);
        else if (c.movesLeft <= 0) finish(false);
        else persist();
        render();
      }, delay);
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

  /* Una jugada possible, si es triga a jugar. */
  useEffect(() => {
    if (s.phase !== 'playing' || s.hint) return;
    const id = setTimeout(() => {
      const moves = scoringMoves(state.current.grid);
      if (moves.length && state.current.phase === 'playing') {
        state.current.hint = moves[Math.floor(Math.random() * moves.length)]!;
        render();
      }
    }, HINT_MS);
    return () => clearTimeout(id);
  });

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
    const start = pointer.current;
    pointer.current = null;
    const c = state.current;
    if (!start || c.phase !== 'playing') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE_PX) {
      const to = Math.abs(dx) > Math.abs(dy)
        ? { row: start.pos.row, col: start.pos.col + Math.sign(dx) }
        : { row: start.pos.row + Math.sign(dy), col: start.pos.col };
      play(start.pos, to);
      return;
    }
    const sel = c.selected;
    if (sel && Math.abs(sel.row - start.pos.row) + Math.abs(sel.col - start.pos.col) === 1) {
      play(sel, start.pos);
    } else {
      c.selected = sel && sel.row === start.pos.row && sel.col === start.pos.col ? null : start.pos;
      render();
    }
  };

  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  const progressPct = Math.min(100, Math.round((s.score / Math.max(1, s.target)) * 100));
  const stars = starsFor(s.score, s.target);

  return (
    <section className="remicrack" data-no-app-swipe>
      <div className="row mode-cap remicrack-cap">
        <h2>RemiCrack</h2>
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
      </div>

      <div className="remicrack-marcador" aria-live="polite">
        <div className="remicrack-dada">
          <span>Nivell</span>
          <strong>{progress.level}</strong>
        </div>
        <div className="remicrack-dada">
          <span>Moviments</span>
          <strong data-moviments={s.movesLeft}>{s.movesLeft}</strong>
        </div>
        <div className="remicrack-dada remicrack-objectiu">
          <span>
            Punts <strong data-punts={s.score}>{s.score.toLocaleString('ca')}</strong> / {s.target.toLocaleString('ca')}
          </span>
          <span className="remicrack-barra" aria-hidden="true">
            <span style={{ width: `${progressPct}%` }} />
            <i style={{ left: '50%' }} />
            <i style={{ left: '75%' }} />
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
              const cls = ['remicrack-cel', sel && 'triada', s.clearing.has(k) && 'esclata', hintKeys.has(k) && 'pista']
                .filter(Boolean)
                .join(' ');
              return (
                <div key={piece?.id ?? k} className={cls} data-fila={r} data-col={c} role="gridcell" aria-label={label(piece)} aria-selected={sel}>
                  {piece && <PieceView piece={piece} />}
                </div>
              );
            }),
          )}
        </div>
        {s.phase === 'animating' && s.lastPoints > 0 && <div className="remicrack-punts">+{s.lastPoints}</div>}

        {s.phase === 'ready' && (
          <div className="remicrack-capa">
            <h3>Nivell {progress.level}</h3>
            <p>
              Fes <strong>{s.target.toLocaleString('ca')} punts</strong> en {s.moves} moviments.
            </p>
            <p className="small">
              Intercanvia dues peces veïnes. Un <strong>trio</strong> (mateix número, colors diferents) o una{' '}
              <strong>escala</strong> (tres seguits del mateix color) esborra tota la fila o la columna. Els{' '}
              <strong>daus</strong> d’aquella línia esclaten i esborren la seva perpendicular. Els daus es mouen sempre
              (la cara puja un número) i fan de qualsevol color; dos daus junts s’emporten tantes fitxes com sumen.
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
              Nivell {progress.level}: {s.score.toLocaleString('ca')} de {s.target.toLocaleString('ca')} punts, {s.movesLeft}{' '}
              moviments.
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
              {s.phase === 'won'
                ? 'El següent nivell serà una mica més difícil.'
                : 'El tornaràs a provar una mica més fàcil.'}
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
    </section>
  );
}
