import { useCallback, useEffect, useRef, useState } from 'react';
import { ColorShape } from '../components/TileView';
import { holdUpdates } from '../pwa/updates';
import {
  MAX_NUMBER,
  POINTS,
  SIZE,
  activeRuns,
  createRng,
  isActive,
  moveKind,
  playMove,
  scoringMoves,
  starsFor,
  swapped,
  type ClearStep,
  type Grid,
  type Mask,
  type Piece,
  type Pos,
  type Rng,
} from '../remicrack/remicrack';
import { afterLevel, levelParams, type Progress } from '../remicrack/dificultat';
import { NO_STATS, clearGame, loadGame, readProgress, saveGame, saveProgress, type GameStats, type SavedGame } from '../remicrack/desat';
import {
  CHAPTER_LENGTH,
  GENERATOR_VERSION,
  chapterName,
  createLevelBoard,
  legacyLayout,
  levelLayout,
  paletteOf,
  type Layout,
} from '../remicrack/nivells';
import { setSoundOn, sfx, soundOn, stopAll } from '../remicrack/so';
interface Props {
  onHome(): void;
}

/**
 * El nivell s'acaba en gastar tots els moviments, o abans si s'arriba a les 3
 * estrelles (llavors cada moviment que queda suma 100). Arribar a l'objectiu
 * no l'acaba: es continua jugant per a més estrelles.
 */
type Phase = 'ready' | 'paused' | 'playing' | 'animating' | 'won' | 'lost';

/** Com es mou una peça en l'intercanvi: cap a on (en caselles) i, si és un dau, quina cara roda. */
interface Motion {
  dx: number;
  dy: number;
  roll?: { from: number; to: number };
  /** Dos daus que xoquen (van fins a mig camí i tornen). */
  clash?: boolean;
}

/** Una línia que s'esborra: d'on surt el raig (la casella de la combinació o del dau) i quan. */
interface Ray {
  id: string;
  delay: number;
  /** La casella de la línia d'on surt el raig (cap als dos costats). */
  origin: number;
  /** El raig perpendicular d'un dau. */
  byDie: boolean;
}

interface State {
  phase: Phase;
  /** El nivell que es juga (pot ser un de ja superat, si es repeteix). */
  level: number;
  /** La forma del tauler, el nom i el rang de números. */
  layout: Layout;
  grid: Grid;
  rng: Rng;
  score: number;
  movesLeft: number;
  moves: number;
  target: number;
  /** L'ajuda de les peces noves en aquesta partida (pot pujar una mica si vas just). */
  help: number;
  hintsLeft: number;
  /** Les pistes del nivell en començar. */
  levelHints: number;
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
  /** Les línies que s'esborren ara. */
  lines: Ray[];
  /** Les peces que acaben d'entrar per dalt (cauen). */
  fresh: Set<string>;
  /** La pista demanada (fins a la jugada següent). */
  hint: [Pos, Pos] | null;
  /** El que surt sobre el tauler en cada pas: punts, cadena. */
  banner: string | null;
  /** El pas de la cadena que es mostra (1 en la jugada; 2, 3… en la reacció en cadena). */
  chain: number;
  bonus: number;
  restored: boolean;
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
/** Retard entre dues línies de combinacions del mateix pas. */
const MATCH_LINE_STEP_MS = 120;
/** Quant dura l'explosió d'una peça. */
const EXPLODE_MS = 520;
/** Quant triguen a caure les peces noves. */
const FALL_MS = 420;
/** Els llindars de les estrelles, en vegades l'objectiu (com `starsFor`). */
const STAR_FACTORS = [1, 1.5, 2] as const;

const key = ({ row, col }: Pos) => `${row},${col}`;
const fmt = (n: number) => n.toLocaleString('ca');
const fmtMult = (n: number) => n.toLocaleString('ca', { maximumFractionDigits: 1 });

/** Una partida nova d'un nivell: la seva forma i una distribució nova de peces. */
function newGame(progress: Progress, level = progress.level): State {
  const replay = level < progress.level;
  // Repetir un nivell ja superat es fa amb la dificultat d'ara, sense els moviments de més dels intents fallats.
  const shape = levelLayout(level);
  const params = levelParams(progress.step, replay ? 0 : progress.fails, shape.family);
  const rng = createRng(Math.floor(Math.random() * 2 ** 31));
  const { grid, layout } = createLevelBoard(shape, rng);
  return {
    phase: 'ready',
    level,
    layout,
    grid,
    rng,
    score: 0,
    movesLeft: params.moves,
    moves: params.moves,
    target: params.target,
    help: params.help,
    hintsLeft: params.hints,
    levelHints: params.hints,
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
    chain: 0,
    bonus: 0,
    restored: false,
  };
}

/** La forma d'una partida desada: la que es va desar (les antigues, el quadrat de 9×9 amb l'1–6). */
function savedLayout(saved: SavedGame, level: number): Layout {
  if (!saved.family) return { ...legacyLayout(level), mask: saved.mask, numbers: saved.numbers };
  const base = levelLayout(level, saved.version ?? GENERATOR_VERSION);
  return { ...base, family: saved.family, name: saved.name ?? base.name, mask: saved.mask, numbers: saved.numbers };
}

function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  const level = saved.level ?? progress.level;
  const { mask: _mask, numbers: _numbers, family: _family, name: _name, version: _version, level: _level, ...rest } = saved;
  return {
    ...newGame(progress, level),
    ...rest,
    level,
    layout: savedLayout(saved, level),
    levelHints: levelParams(progress.step, progress.fails).hints,
    phase: 'paused',
    restored: true,
  };
}

/**
 * Primer les línies de les combinacions (el raig surt del trio o l'escala cap
 * als dos costats) i, quan ja s'han netejat, els raigs perpendiculars dels
 * daus, un rere l'altre (surten del dau). Dins de cada línia, peça a peça; els
 * buits se salten.
 */
function clearTimeline(step: ClearStep, mask: Mask) {
  const delays = new Map<string, number>();
  const rays: Ray[] = [];
  const along = (id: string, pos: Pos) => (id[0] === 'r' ? pos.col : pos.row);
  const onLine = (id: string, pos: Pos) => (id[0] === 'r' ? pos.row : pos.col) === Number(id.slice(1));
  const sweep = (ray: Ray) => {
    const index = Number(ray.id.slice(1));
    let end = ray.delay;
    for (let k = 0; k < SIZE; k++) {
      const pos = ray.id[0] === 'r' ? { row: index, col: k } : { row: k, col: index };
      if (!isActive(mask, pos)) continue;
      const d = ray.delay + Math.abs(k - ray.origin) * CELL_STEP_MS;
      end = Math.max(end, d);
      const prev = delays.get(key(pos));
      if (prev === undefined || d < prev) delays.set(key(pos), d);
    }
    rays.push(ray);
    return end;
  };
  const dieLines = new Set(step.dieLines);
  let end = 0;
  step.lines
    .filter((id) => !dieLines.has(id))
    .forEach((id, i) => {
      const cells = step.matched.filter((p) => onLine(id, p)).map((p) => along(id, p));
      const origin = cells.length ? cells[Math.floor(cells.length / 2)]! : 0;
      end = Math.max(end, sweep({ id, delay: i * MATCH_LINE_STEP_MS, origin, byDie: false }));
    });
  let at = end + 120;
  for (const id of step.lines.filter((l) => dieLines.has(l))) {
    // El dau que obre aquesta línia: és sobre la línia, a la creu amb una línia anterior.
    const die = step.diceAt.find((p) => onLine(id, p));
    sweep({ id, delay: at, origin: die ? along(id, die) : 0, byDie: true });
    at += LINE_STEP_MS;
  }
  const last = Math.max(0, ...delays.values());
  // El que no és de cap línia (la creu de la construcció, els daus junts) esclata al final.
  const clearing = new Map<string, number>();
  for (const p of step.removed) clearing.set(key(p), delays.get(key(p)) ?? last);
  const total = Math.max(0, ...clearing.values()) + EXPLODE_MS;
  return { clearing, rays, total };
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

/** Una fitxa del Remigi amb el fons del seu color, el número gran en blanc i el símbol a la cantonada. */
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

/** La silueta d'una forma, en petit (a l'entrada del nivell i al botó per continuar). */
export function Silueta({ mask, className }: { mask: Mask; className?: string }) {
  return (
    <span className={className ? `rc-silueta ${className}` : 'rc-silueta'} aria-hidden="true">
      {mask.flatMap((row, r) => row.map((on, c) => <i key={`${r},${c}`} className={on ? 'on' : undefined} />))}
    </span>
  );
}

/** Les deu posicions del capítol: les superades, la d'ara i les que vénen. */
function Capitol({ level }: { level: number }) {
  const slot = (level - 1) % CHAPTER_LENGTH;
  const chapter = Math.ceil(level / CHAPTER_LENGTH);
  return (
    <span className="rc-capitol" role="img" aria-label={`Capítol ${chapter}: nivell ${slot + 1} de ${CHAPTER_LENGTH}`}>
      {Array.from({ length: CHAPTER_LENGTH }, (_, i) => (
        <i key={i} className={i < slot ? 'fet' : i === slot ? 'ara' : undefined} />
      ))}
    </span>
  );
}

/**
 * La safata: el fons del tauler, que ressegueix les caselles actives. Cada
 * casella activa sap quins costats toquen un buit (o la vora) i hi dibuixa el
 * contorn, amb la cantonada arrodonida quan dos costats ho són.
 */
function Safata({ mask }: { mask: Mask }) {
  return (
    <div className="rc-safata" aria-hidden="true">
      {mask.flatMap((row, r) =>
        row.map((on, c) => {
          if (!on) return <i key={`${r},${c}`} />;
          const edge = (dr: number, dc: number) => !isActive(mask, { row: r + dr, col: c + dc });
          const cls = ['rc-slot', (r + c) % 2 ? 'senar' : 'parell', edge(-1, 0) && 'v-n', edge(1, 0) && 'v-s', edge(0, -1) && 'v-o', edge(0, 1) && 'v-e']
            .filter(Boolean)
            .join(' ');
          return <i key={`${r},${c}`} className={cls} />;
        }),
      )}
    </div>
  );
}

/** Les estrelles grans del final: les guanyades apareixen una rere l'altra. */
function EstrellesFinal({ stars }: { stars: number }) {
  return (
    <p className="rc-final-estrelles" aria-label={`${stars} ${stars === 1 ? 'estrella' : 'estrelles'}`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < stars ? 'guanyada' : undefined} style={{ '--n': i } as React.CSSProperties}>
          ★
        </span>
      ))}
    </p>
  );
}

/** L'explicació llarga de les regles (a l'ajuda). */
function Regles({ target, moves, numbers }: { target: number; moves: number; numbers: number }) {
  return (
    <>
      <p>
        Intercanvia dues peces veïnes (toca-les una rere l’altra o llisca el dit). Un <strong>trio</strong> (mateix
        número, colors diferents) o una <strong>escala</strong> (tres seguits del mateix color) esborra tota la fila o
        la columna, també a l’altra banda dels buits.
      </p>
      <p>
        Els <strong>daus</strong> d’aquella línia esclaten i esborren la seva perpendicular. Es mouen sempre (rodant: la
        cara puja un número) i fan de qualsevol color; dos daus junts s’emporten tantes fitxes com sumen.
      </p>
      <p>
        Els buits tallen el tauler: no s’hi pot moure res a través. Les peces cauen dins de cada tram i n’entren de noves
        per dalt de cada tram. Les combinacions que es formen soles fan una <strong>reacció en cadena</strong>, que
        multiplica els punts (×2, ×3, ×5…).
      </p>
      <p>
        En aquest nivell, les fitxes van de l’1 al {numbers}. Estrelles: ★ en arribar a {fmt(target)}, ★★ a{' '}
        {fmt(Math.round(target * 1.5))} i ★★★ a {fmt(target * 2)}. El nivell s’acaba quan gastes els {moves} moviments,
        encara que ja hagis arribat a l’objectiu; només s’acaba abans si arribes a ★★★, i llavors cada moviment que et
        quedi suma {POINTS.spareMove}.
      </p>
    </>
  );
}

/**
 * RemiCrack: intercanvia dues peces veïnes; un trio o una escala esborra tota
 * la fila o la columna, i els daus que hi ha esclaten la perpendicular. Cada
 * nivell té la seva forma. Cal arribar a l'objectiu de punts amb els moviments
 * que hi ha. Regles: `docs/REMICRACK.md`.
 */
export function RemiCrackScreen({ onHome }: Props) {
  const [progress, setProgress] = useState<Progress>(readProgress);
  const state = useRef<State>(initialState(progress));
  const [, setVersion] = useState(0);
  const [sound, setSound] = useState(soundOn);
  const [help, setHelp] = useState(false);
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
      mask: c.layout.mask,
      numbers: c.layout.numbers,
      level: c.level,
      family: c.layout.family,
      name: c.layout.name,
      version: c.layout.version,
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
    const next = afterLevel(readProgress(), won, c.score, c.level);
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
   * de cada pas parpellejant, el raig que recorre cada línia que s'esborra (i
   * després el perpendicular de cada dau), les peces que esclaten una rere
   * l'altra i les noves que cauen. Cada cosa amb el seu so.
   */
  const play = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      if (c.phase !== 'playing') return;
      const mask = c.layout.mask;
      const kind = moveKind(c.grid, a, b, mask);
      if (kind === 'invalid') {
        if (isActive(mask, b) && c.grid[b.row]?.[b.col]) refuse(a, b);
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
      const result = playMove(c.grid, a, b, c.rng, { help: c.help, mask, numbers: c.layout.numbers });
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
        // 2. El motiu: primer, les peces que han fet la jugada parpellegen (més estona en les reaccions en cadena).
        const motiuMs = step.matched.length ? (step.chain > 1 ? MOTIU_CHAIN_MS : MOTIU_MS) * pace : 0;
        if (motiuMs > 0) {
          later(() => {
            c.motiu = new Set(step.matched.map(key));
            c.chain = step.chain;
            c.banner = step.chain > 1 ? `Cadena ${step.chain} · punts ×${fmtMult(step.multiplier)}` : null;
            if (step.chain > 1) sfx.chain(step.chain, 0);
            for (let t = 0; t < motiuMs - 50; t += BLINK_MS * pace) sfx.blink(step.chain, t / 1000);
            render();
          }, at);
          at += motiuMs;
        }

        // 3. Després, el raig de la línia i, quan s'ha netejat, el raig perpendicular de cada dau.
        const timeline = clearTimeline(step, mask);
        // Les cadenes llargues, una mica més àgils.
        const speed = pace * (step.chain > 2 ? 0.8 : 1);
        later(() => {
          c.motiu = new Set();
          c.chain = step.chain;
          c.clearing = new Map([...timeline.clearing].map(([k, d]) => [k, d * speed]));
          c.lines = timeline.rays.map((l) => ({ ...l, delay: l.delay * speed }));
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
        c.chain = 0;
        c.phase = 'playing';
        if (c.movesLeft <= 0) finish(c.score >= c.target);
        // Amb les 3 estrelles ja no hi ha res més a guanyar: s'acaba sol i els moviments que queden sumen.
        else if (c.score >= c.target * STAR_FACTORS[2]) finish(true);
        else persist();
        render();
      }, at);
    },
    [render, finish, persist, refuse],
  );

  /** Prepara un nivell (per defecte, el que toca): la seva forma, amb una distribució nova de peces. */
  const prepare = useCallback(
    (level?: number) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      clearGame();
      setHelp(false);
      const p = readProgress();
      state.current = newGame(p, level ?? p.level);
      render();
    },
    [render],
  );

  const start = useCallback(() => {
    const c = state.current;
    if (c.phase !== 'ready') return;
    c.phase = 'playing';
    sfx.start();
    persist();
    render();
  }, [render, persist]);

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
    const moves = scoringMoves(c.grid, c.layout.mask);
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

  /* Clic (o toc) per triar i clic a la veïna; o lliscar el dit cap a la veïna. Els buits no responen. */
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

  const mask = s.layout.mask;
  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  const maxScore = s.target * STAR_FACTORS[2];
  const progressPct = Math.min(100, (s.score / Math.max(1, maxScore)) * 100);
  const stars = starsFor(s.score, s.target);
  const title = `Nivell ${s.level} · ${s.layout.name}`;
  const ended = s.phase === 'won' || s.phase === 'lost';
  /* El nivell que ve després d'una victòria (el que toca jugar ara) i la seva forma. */
  const nextLevel = progress.level;
  const nextLayout = s.phase === 'won' ? levelLayout(nextLevel) : null;

  /* El desglossament del final: d'on surten els punts i què ha faltat per a cada estrella. */
  const playScore = s.score - s.bonus;
  const nextStar = STAR_FACTORS.map((f) => Math.round(s.target * f)).find((v) => s.score < v);

  return (
    <section className="remicrack" data-no-app-swipe data-paleta={paletteOf(s.layout.chapter)}>
      {/* El fons: un paisatge difuminat, amb la paleta del capítol. */}
      <div className="rc-paisatge" aria-hidden="true">
        <span className="rc-sol" />
        <span className="rc-muntanya rc-muntanya-1" />
        <span className="rc-muntanya rc-muntanya-2" />
        <span className="rc-turo rc-turo-1" />
        <span className="rc-turo rc-turo-2" />
      </div>

      <div className="rc-columna">
        <header className="rc-cap">
          <button type="button" className="rc-boto-rodo" aria-label="Inici" onClick={onHome}>
            ←
          </button>
          <div className="rc-titol">
            <h2>{title}</h2>
            <span className="rc-subtitol">
              <Capitol level={s.level} />
              <span>{chapterName(s.layout.chapter)}</span>
            </span>
          </div>
          <button
            type="button"
            className="rc-boto-rodo"
            aria-label="Com es juga"
            aria-pressed={help}
            onClick={() => setHelp((h) => !h)}
          >
            ?
          </button>
          <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={toggleSound}>
            {sound ? '🔊' : '🔇'}
          </button>
        </header>

        <div className="rc-hud" aria-live="polite">
          <div className="rc-moviments" data-pocs={s.movesLeft <= 3 ? '' : undefined}>
            <strong data-moviments={s.movesLeft}>{s.movesLeft}</strong>
            <span>{s.movesLeft === 1 ? 'moviment' : 'moviments'}</span>
          </div>
          <div className="rc-marcador">
            <div className="rc-punts-linia">
              <strong data-punts={s.score}>{fmt(s.score)}</strong>
              <span className="rc-objectiu">
                {s.score >= s.target ? (
                  <>Objectiu assolit: continua</>
                ) : (
                  <>
                    objectiu <b>{fmt(s.target)}</b>
                  </>
                )}
              </span>
            </div>
            {/* Una sola barra fins a les 3 estrelles (el doble de l'objectiu), amb cada estrella al seu llindar real. */}
            <div
              className="remicrack-barra"
              role="meter"
              aria-label="Punts"
              aria-valuemin={0}
              aria-valuemax={maxScore}
              aria-valuenow={Math.min(s.score, maxScore)}
            >
              <span className="rc-barra-ple" style={{ width: `${progressPct}%` }} />
              {STAR_FACTORS.map((f, i) => {
                const value = Math.round(s.target * f);
                return (
                  <span
                    key={f}
                    className={s.score >= value ? 'rc-fita assolit' : 'rc-fita'}
                    style={{ left: `${(f / STAR_FACTORS[2]) * 100}%` }}
                    title={`${'★'.repeat(i + 1)} ${fmt(value)}`}
                  >
                    ★
                  </span>
                );
              })}
            </div>
            <span className="rc-llindars">
              {STAR_FACTORS.map((f, i) => {
                const value = Math.round(s.target * f);
                return (
                  <span key={f} className={s.score >= value ? 'assolit' : undefined} style={{ left: `${(f / STAR_FACTORS[2]) * 100}%` }}>
                    <span className="rc-amagat">{'★'.repeat(i + 1)} </span>
                    {fmt(value)}
                  </span>
                );
              })}
            </span>
          </div>
        </div>

        <div className="remicrack-embolcall" data-cadena={s.chain > 1 ? Math.min(s.chain, 6) : undefined}>
          <Safata mask={mask} />
          <div
            className="remicrack-tauler"
            role="grid"
            aria-label={`Tauler: ${s.layout.name}`}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (pointer.current = null)}
          >
            {s.grid.map((row, r) =>
              row.map((piece, c) => {
                const k = `${r},${c}`;
                // Els buits permanents: no admeten peces ni tocs.
                if (!mask[r]![c]) return <div key={`buit-${k}`} className="remicrack-buit" aria-hidden="true" />;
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
                  '--i': r + c,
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
            {/* Els raigs, només damunt dels trams actius de cada línia (un buit no s'il·lumina). */}
            {s.lines.flatMap(({ id, delay, origin, byDie }) => {
              const index = Number(id.slice(1));
              const row = id[0] === 'r';
              return activeRuns(mask, id).map(({ from, to }) => {
                const length = to - from + 1;
                const pivot = Math.min(100, Math.max(0, ((origin - from + 0.5) / length) * 100));
                return (
                  <span
                    key={`${id}-${from}`}
                    className={`rc-raig ${row ? 'rc-raig-fila' : 'rc-raig-columna'}${byDie ? ' rc-raig-dau' : ''}`}
                    style={
                      {
                        '--retard': `${delay}ms`,
                        '--llarg': length,
                        '--origen': `${pivot}%`,
                        [row ? 'top' : 'left']: `calc(var(--rc-marge) + var(--rc-cel) * ${index})`,
                        [row ? 'left' : 'top']: `calc(var(--rc-marge) + var(--rc-cel) * ${from})`,
                      } as unknown as React.CSSProperties
                    }
                    aria-hidden="true"
                  />
                );
              });
            })}
          </div>
          {s.banner && (
            <div className={s.chain > 1 ? 'remicrack-punts rc-cadena' : 'remicrack-punts'} key={s.banner + s.score}>
              {s.banner}
            </div>
          )}

          {s.phase === 'ready' && !help && (
            <div className="remicrack-capa rc-capa-entrada">
              <div className="rc-targeta">
                <p className="rc-capitol-nom">
                  Capítol {s.layout.chapter} · {chapterName(s.layout.chapter)}
                </p>
                <h3>{title}</h3>
                <Capitol level={s.level} />
                <Silueta mask={mask} />
                <p className="rc-entrada-objectiu">
                  Fes <strong>{fmt(s.target)} punts</strong> en <strong>{s.moves} moviments</strong>
                </p>
                <p className="small">
                  Fitxes de l’1 al {s.layout.numbers} ·{' '}
                  {s.levelHints > 0 ? (s.levelHints === 1 ? '1 pista' : `${s.levelHints} pistes`) : 'sense pistes'}
                  {s.level < progress.level ? ' · nivell ja superat' : ''}
                </p>
                <button type="button" className="rc-boto-gran" onClick={start}>
                  Comença
                </button>
              </div>
            </div>
          )}
          {s.phase === 'paused' && !help && (
            <div className="remicrack-capa">
              <div className="rc-targeta">
                <h3>Partida desada</h3>
                <p>
                  {title}: {fmt(s.score)} de {fmt(s.target)} punts, {s.movesLeft} moviments.
                </p>
                <div className="row remicrack-capa-botons">
                  <button type="button" className="rc-boto-gran" onClick={resume}>
                    Continua
                  </button>
                  <button type="button" className="secondary" onClick={() => prepare(s.level)}>
                    Torna a començar
                  </button>
                </div>
              </div>
            </div>
          )}
          {ended && !help && (
            <div className="remicrack-capa rc-capa-final" role="dialog" aria-label={s.phase === 'won' ? 'Nivell superat' : 'Nivell no superat'}>
              <div className="rc-targeta">
                <EstrellesFinal stars={s.phase === 'won' ? stars : 0} />
                <h3>{s.phase === 'won' ? 'Nivell superat!' : 'Gairebé!'}</h3>
                <p className="rc-final-punts">
                  <strong>{fmt(s.score)}</strong> punts
                </p>
                <p className="small">
                  {s.phase === 'lost'
                    ? `T’han faltat ${fmt(s.target - s.score)} punts per a l’objectiu.`
                    : s.movesLeft > 0
                      ? `★★★ amb ${s.movesLeft} ${s.movesLeft === 1 ? 'moviment' : 'moviments'} de sobres: +${fmt(s.bonus)}.`
                      : nextStar !== undefined
                        ? `Per a la següent estrella en calien ${fmt(nextStar - s.score)} més.`
                        : `Has fet servir els ${s.moves} moviments.`}
                </p>
                <div className="rc-final-botons">
                  {s.phase === 'won' && nextLayout ? (
                    <>
                      <button type="button" className="rc-boto-gran rc-seguent" onClick={() => prepare(nextLevel)}>
                        <Silueta mask={nextLayout.mask} className="rc-silueta-boto" />
                        <span>
                          Nivell {nextLevel} →<small>{nextLayout.name}</small>
                        </span>
                      </button>
                      <button type="button" className="secondary rc-repeteix" onClick={() => prepare(s.level)}>
                        ↻ Repeteix el nivell {s.level}
                      </button>
                    </>
                  ) : (
                    <button type="button" className="rc-boto-gran rc-repeteix" onClick={() => prepare(s.level)}>
                      ↻ Torna-hi · nivell {s.level}
                    </button>
                  )}
                </div>
                <details className="rc-resum">
                  <summary>Resum de la partida</summary>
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
                          <span>{'★'.repeat(i + 1)}</span> {fmt(value)} — {ok ? 'aconseguida' : `en falten ${fmt(value - s.score)}`}
                        </li>
                      );
                    })}
                  </ul>
                  <div className="rc-estadistiques">
                    <Dada label="Línies" value={s.stats.lines} />
                    <Dada label="Daus esclatats" value={s.stats.dice} />
                    <Dada label="Cadena màx." value={`×${Math.max(1, s.stats.maxChain)}`} />
                    <Dada label="Millor jugada" value={s.stats.bestMove} />
                    <Dada label="Peces" value={s.stats.pieces} />
                    <Dada label="Rècord" value={Math.max(progress.best, s.score)} />
                  </div>
                </details>
              </div>
            </div>
          )}
          {help && (
            <div className="remicrack-capa rc-capa-ajuda" role="dialog" aria-label="Com es juga">
              <div className="rc-targeta rc-ajuda">
                <h3>Com es juga</h3>
                <Regles target={s.target} moves={s.moves} numbers={s.layout.numbers} />
                <button type="button" className="rc-boto-gran" onClick={() => setHelp(false)}>
                  Entesos
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="rc-peu">
          <details className="rc-detalls">
            <summary>📊 Dades</summary>
            <div className="rc-estadistiques">
              <Dada label="Línies" value={s.stats.lines} />
              <Dada label="Daus esclatats" value={s.stats.dice} />
              <Dada label="Cadena màx." value={`×${Math.max(1, s.stats.maxChain)}`} />
              <Dada label="Millor jugada" value={s.stats.bestMove} />
              <Dada label="Peces" value={s.stats.pieces} />
              <Dada label="Rècord" value={Math.max(progress.best, s.score)} />
            </div>
          </details>
          <button
            type="button"
            className="rc-pista"
            onClick={askHint}
            disabled={s.phase !== 'playing' || s.hintsLeft <= 0 || s.hint !== null}
          >
            {s.levelHints > 0 && s.hintsLeft > 0 && <span aria-hidden="true">💡 </span>}
            {s.levelHints === 0
              ? 'Sense pistes'
              : s.hintsLeft > 0
                ? `Pista (${s.hintsLeft === 1 ? 'en queda 1' : `en queden ${s.hintsLeft}`})`
                : 'No queden pistes'}
          </button>
        </div>
      </div>
    </section>
  );
}
