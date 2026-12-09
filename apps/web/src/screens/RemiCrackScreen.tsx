import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackIcon,
  FlameIcon,
  HelpIcon,
  LeafIcon,
  NextIcon,
  ReplayIcon,
  ResetIcon,
  SpeakerIcon,
  MusicIcon,
} from '../components/icons';
import { holdUpdates } from '../pwa/updates';
import {
  facesOf,
  POINTS,
  SIZE,
  activeRuns,
  canHammer,
  canSwap,
  createRng,
  freeSwap,
  freeSwapTargets,
  comboTargets,
  lineMultiplier,
  hammer,
  isActive,
  linked,
  moveKind,
  playMove,
  renewTiles,
  scoringMoves,
  starsFor,
  swapped,
  emptyCells,
  type Cell,
  type Cells,
  type ClearStep,
  type Grid,
  type Mask,
  type MoveResult,
  type Piece,
  type Pos,
  type Rng,
} from '../remicrack/remicrack';
import { CHRISTMAS_ELEMENTS, ELEMENTS, ELEMENT_ORDER, dicedAsBulbs, isChristmasDate, spawnExtras, withCover, withSeason, type ElementId } from '../remicrack/elements';
import { musicOn, setMusicOn, startCarol, stopCarol } from '../remicrack/nadala';
import { afterLevel, levelParams, type Progress, type Rhythm } from '../remicrack/dificultat';
import {
  EXTRA_MOVES,
  HELP_IDS,
  NO_STATS,
  clearGame,
  dailyGift,
  gainHelp,
  loadGame,
  markSeen,
  openLevels,
  readHelps,
  levelPrize,
  gainHelps,
  readMarks,
  recordStreak,
  addPlayTime,
  readOpenedChests,
  markChestOpened,
  readProgress,
  readSeen,
  readStars,
  recordStars,
  resetAll,
  saveGame,
  saveProgress,
  spendHelp,
  type GameStats,
  type HelpId,
  type PrizeId,
  type SavedGame,
} from '../remicrack/desat';
import { RemiCrackMapa } from './RemiCrackMapa';
import { applyTier, isLight, probeFrames, useLight } from '../remicrack/rendiment';
import { RemiCrackCofre } from './RemiCrackCofre';
import type { Chest } from '../remicrack/cofres';
import { RemiCrackEntrada } from './RemiCrackEntrada';
import { RemiCrackNivell } from './RemiCrackNivell';
import { ElementCard, ElementList, ElementSample, PieceView, RollingDie, label } from './RemiCrackPeces';
import {
  CHAPTER_LENGTH,
  GENERATOR_VERSION,
  chapterName,
  createLevelBoard,
  legacyLayout,
  levelLayout,
  maskSize,
  type Layout,
} from '../remicrack/nivells';
import { sceneFor, THEMES, themeOf } from '../remicrack/fons';
import { RemiCrackFons } from './RemiCrackFons';
import { ELEMENT_SFX, playElements, setSoundOn, sfx, sfxMore, soundOn, stopAll } from '../remicrack/so';

import { HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { useCloudContext, type CloudHandle } from '../cloud/useCloud';
import { useRemiCrackSync } from '../cloud/useRemiCrackSync';
import { useGridSwipe } from '../ui/useGridSwipe';
import { preloadFirebase } from '../cloud/firebase';

interface Props {
  /** Tornar a l'inici del Remigi (sense, a l'app RemiCrack instal·lada). */
  onHome?(): void;
  /** El nom amb què surts a la classificació del RemiCrack (el teu nom a Remigi). */
  playerName?: string;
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
  /** Les caselles especials (daurades, brutes, miralls, portals…). */
  cells: Cells;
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
  /** El ritme del nivell: normal, difícil o de descans. */
  rhythm: Rhythm;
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
  /** L'ajuda que s'està fent servir (el martell o l'intercanvi lliure esperen que toquis el tauler). */
  tool: 'martell' | 'canvi' | null;
  /** L'estrella de Nadal acaba d'esclatar: tot el tauler s'il·lumina. */
  burst: boolean;
  /** Quan comença l'ona de l'estrella (ms des del començament del pas). */
  burstAt?: number;
}

/** Les fitxes especials de la franja de dalt: les que ajuden; per Nadal (fins a l'1 de gener), només la bombeta i l'estrella. */
function specialTiles(christmas: boolean): ElementId[] {
  return christmas ? [...CHRISTMAS_ELEMENTS] : ELEMENT_ORDER.filter((id) => ELEMENTS[id].group === 'ajuda');
}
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
/** L'estrella de Nadal: la pausa des que el raig la toca, cada anell de l'ona que esclata tot el tauler i quant dura cada explosió. */
const STAR_PAUSE_MS = 450;
const STAR_RING_MS = 190;
const STAR_EXPLODE_MS = 900;
/** Quant triguen a caure les peces noves. */
const FALL_MS = 420;
/** Els llindars de les estrelles, en vegades l'objectiu (com `starsFor`). */
const STAR_FACTORS = [1, 1.5, 2] as const;

const key = ({ row, col }: Pos) => `${row},${col}`;
const fmt = (n: number) => n.toLocaleString('ca');
const fmtMult = (n: number) => n.toLocaleString('ca', { maximumFractionDigits: 1 });

/**
 * La forma d'un nivell amb la seva capa de neu o de glaç (alguns nivells) i
 * els elements de la temporada (per Nadal, les bombetes i l'estrella).
 */
function seasonalLayout(level: number, version?: number): Layout {
  const base = version === undefined ? levelLayout(level) : levelLayout(level, version);
  return { ...base, elements: withSeason(withCover(base.elements, level), new Date()) };
}

/** Una partida nova d'un nivell: la seva forma i una distribució nova de peces. */
function newGame(progress: Progress, level = progress.level): State {
  const replay = level < progress.level;
  // Repetir un nivell ja superat es fa amb la dificultat d'ara, sense els moviments de més dels intents fallats.
  const shape = seasonalLayout(level);
  const rng = createRng(Math.floor(Math.random() * 2 ** 31));
  const { grid, cells, layout } = createLevelBoard(shape, rng);
  const params = levelParams(progress.step, replay ? 0 : progress.fails, layout.family, level, layout.elements);
  return {
    phase: 'ready',
    level,
    layout,
    grid,
    cells,
    rng,
    score: 0,
    movesLeft: params.moves,
    moves: params.moves,
    target: params.target,
    help: params.help,
    hintsLeft: params.hints,
    levelHints: params.hints,
    rhythm: params.rhythm,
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
    tool: null,
    burst: false,
  };
}

/** La forma d'una partida desada: la que es va desar (les antigues, el quadrat de 9×9 amb l'1–6). */
function savedLayout(saved: SavedGame, level: number): Layout {
  if (!saved.family) return { ...legacyLayout(level), ...(saved.name ? { name: saved.name } : {}), mask: saved.mask, numbers: saved.numbers };
  const base = seasonalLayout(level, saved.version ?? GENERATOR_VERSION);
  // Les bombetes i l'estrella es queden amb la partida, encara que s'acabi el desembre.
  const christmas = saved.grid.some((row) => row.some((p) => p?.kind === 'estrella' || (p?.kind === 'tile' && p.special === 'bombeta')));
  const elements = christmas && !isChristmasDate(new Date()) ? [...base.elements, ...CHRISTMAS_ELEMENTS] : base.elements;
  return { ...base, elements, family: saved.family, name: saved.name ?? base.name, mask: saved.mask, numbers: saved.numbers };
}

function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  const level = saved.level ?? progress.level;
  const { mask: _mask, numbers: _numbers, family: _family, name: _name, version: _version, level: _level, cells: _cells, ...rest } = saved;
  return {
    ...newGame(progress, level),
    ...rest,
    level,
    layout: savedLayout(saved, level),
    cells: saved.cells ?? emptyCells(),
    levelHints: levelParams(progress.step, progress.fails).hints,
    rhythm: 'normal',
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
  // L'estrella: quan el raig la toca, una ona lenta surt d'ella i fa esclatar el tauler anell a anell.
  let starAt: number | undefined;
  if (step.star) {
    const star = step.star;
    starAt = (delays.get(key(star)) ?? 0) + STAR_PAUSE_MS;
    for (const p of step.removed) {
      if (delays.has(key(p)) && delays.get(key(p))! <= starAt - STAR_PAUSE_MS) continue;
      const ring = Math.max(Math.abs(p.row - star.row), Math.abs(p.col - star.col));
      clearing.set(key(p), starAt + ring * STAR_RING_MS);
    }
  }
  const total = clearing.size ? Math.max(0, ...clearing.values()) + (step.star ? STAR_EXPLODE_MS : EXPLODE_MS) : 0;
  return { clearing, rays, total, starAt };
}

/** La silueta d'una forma, en petit (a l'entrada del nivell i al botó per continuar). */
export function Silueta({ mask, className }: { mask: Mask; className?: string }) {
  const size = maskSize(mask);
  return (
    <span className={className ? `rc-silueta ${className}` : 'rc-silueta'} style={{ '--rc-n': size } as React.CSSProperties} aria-hidden="true">
      {mask
        .slice(0, size)
        .flatMap((row, r) => row.slice(0, size).map((on, c) => <i key={`${r},${c}`} className={on ? 'on' : undefined} />))}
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
const Safata = memo(function Safata({ mask, size }: { mask: Mask; size: number }) {
  return (
    <div className="rc-safata" aria-hidden="true">
      {mask.slice(0, size).flatMap((row, r) =>
        row.slice(0, size).map((on, c) => {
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
});

/**
 * Les estrelles del final, com les dels jeroglífics («Ho veus?»): surten d'una
 * en una amb un bot, les guanyades daurades i les altres apagades. Aquí no
 * s'esvaeixen: a sota hi ha els botons.
 */
function EstrellesFinal({ stars }: { stars: number }) {
  return (
    <div className="quiz-encert-fila rc-final-estrelles" role="img" aria-label={`${stars} ${stars === 1 ? 'estrella' : 'estrelles'}`}>
      {[0, 1, 2].map((at) => (
        <span
          key={at}
          className={at < stars ? 'quiz-encert-estrella plena' : 'quiz-encert-estrella'}
          style={{ animationDelay: `${0.15 + at * 0.22}s` }}
        >
          ★
        </span>
      ))}
    </div>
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
        Una <strong>jugada doble</strong>, que esborra dues línies o més alhora, multiplica els punts: ×2 amb dues
        línies, ×3,5 amb tres. Quan tries una fitxa, les veïnes amb què combina porten un marc verd i, si la jugada és
        doble, «×2».
      </p>
      <p>
        Els buits tallen el tauler: no s’hi pot moure res a través. Les peces cauen dins de cada tram i n’entren de noves
        per dalt de cada tram. Les combinacions que es formen soles fan una <strong>reacció en cadena</strong>, que
        multiplica els punts de cada pas (×1,5, ×2… fins a ×3).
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

/** Com entren les peces noves en aquesta partida. */
function spawnOf(c: State) {
  return { help: c.help, mask: c.layout.mask, numbers: c.layout.numbers, cells: c.cells, extras: spawnExtras(c.layout.elements), bulbs: dicedAsBulbs(c.layout.elements) };
}

/**
 * RemiCrack: intercanvia dues peces veïnes; un trio o una escala esborra tota
 * la fila o la columna, i els daus que hi ha esclaten la perpendicular. Cada
 * nivell té la seva forma. Cal arribar a l'objectiu de punts amb els moviments
 * que hi ha. Regles: `docs/REMICRACK.md`.
 */
export function RemiCrackScreen({ onHome, playerName = '' }: Props) {
  const [progress, setProgress] = useState<Progress>(readProgress);
  // Inicialització mandrosa: un render d'una peça o d'una animació no ha de
  // llegir la partida desada ni generar un tauler nou que després es descarta.
  const [state] = useState(() => ({ current: initialState(progress) }));
  const [, setVersion] = useState(0);
  const [sound, setSound] = useState(soundOn);
  /** La nadala de fons (per Nadal, fins a l'1 de gener). */
  const [music, setMusic] = useState(musicOn);
  const christmas = isChristmasDate(new Date());
  const [help, setHelp] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  /** S'obre pel camí dels nivells; el joc, en triar-ne un. */
  const [view, setView] = useState<'mapa' | 'joc'>('mapa');
  // Als mòbils de gama baixa (mode lleuger, `remicrack/rendiment.ts`), sense les portes de l'entrada.
  const [portada, setPortada] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !isLight());
  /** Mode lleuger: menys efectes i menys memòria (només als mòbils que ho necessiten). */
  const light = useLight();
  useEffect(() => applyTier(), [light]);
  // Al camí, una mesura dels fotogrames decideix si cal el mode lleuger (una vegada per sessió).
  useEffect(() => {
    if (view === 'mapa') probeFrames();
  }, [view]);
  const [preview, setPreview] = useState<State | null>(null);
  const startAfterIntro = useRef(false);
  const previewDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = previewDialog.current;
    if (preview && view === 'mapa' && dialog && !dialog.open) dialog.showModal();
  }, [preview, view]);
  const [levelStars, setLevelStars] = useState<Record<number, number>>(readStars);
  const [celebrate, setCelebrate] = useState<{ level: number; stars: number } | null>(null);
  /** Les ajudes que té el jugador, i el regal del dia (si n'hi ha avui). */
  const [helps, setHelps] = useState(readHelps);
  const [gift, setGift] = useState<HelpId | null>(null);
  /** Els cofres del camí ja oberts i el que s'està obrint ara. */
  const [openedChests, setOpenedChests] = useState(readOpenedChests);
  /** El temps jugat i la ratxa (als costats del camí, a la tauleta i l'ordinador). */
  const [marks, setMarks] = useState(readMarks);
  const [chest, setChest] = useState<Chest | null>(null);
  /** Els elements que ja s'han presentat, i la presentació oberta (en tocar un element). */
  const [seen, setSeen] = useState(readSeen);
  const [card, setCard] = useState<ElementId | null>(null);
  /** Les ajudes guanyades en acabar el nivell (tantes com estrelles). */
  const [won, setWon] = useState<PrizeId[]>([]);
  const render = useCallback(() => setVersion((v) => v + 1), []);
  /*
   * Amb el compte de Google, el progrés (nivell, ajudes, estrelles i cofres)
   * es desa també al compte i es recupera en un altre aparell (`remicrack/nuvol.ts`).
   */
  const cloud = useCloudContext();
  // Estable: RemiCrack es pinta molt sovint (animacions) i només compten aquests canvis.
  const cloudChanges = useMemo(() => [progress, helps, levelStars, openedChests], [progress, helps, levelStars, openedChests]);
  const cloudReady = useRemiCrackSync(cloud?.user?.uid ?? null, cloud?.checking ?? false, cloudChanges, () => {
    setProgress(readProgress());
    setHelps(readHelps());
    setLevelStars(readStars());
    setOpenedChests(readOpenedChests());
    setMarks(readMarks());
  }, playerName);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  /**
   * El dit sobre el tauler (`ui/useGridSwipe.ts`): tocar una fitxa i la veïna,
   * o lliscar-la cap a la veïna. Amb una eina triada (martell, intercanvi), tot
   * és un toc. Les funcions es criden després de pintar, quan ja existeixen.
   */
  const { handlers: swipeHandlers, cancel: cancelSwipe } = useGridSwipe({
    canStart: () => state.current.phase === 'playing',
    canSwipe: () => !state.current.tool,
    onSwipe: (a, b) => play(a, b),
    onTap: (pos) => tapCell(pos),
  });
  /** Com quedarà la partida quan acabi l'animació: és el que es desa si es tanca l'app a mig moure. */
  const pending = useRef<{ grid: Grid; cells: Cells; score: number; movesLeft: number; stats: GameStats } | null>(null);
  const s = state.current;
  /** Les pistes que es poden demanar: les del nivell i les guardades (guanyades als nivells i als cofres). */
  const hintsTotal = s.hintsLeft + helps.pista;

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  const persist = useCallback(() => {
    const c = state.current;
    if (c.phase === 'ready' || c.phase === 'won' || c.phase === 'lost') return;
    const end = c.phase === 'animating' ? pending.current : null;
    saveGame({
      grid: end?.grid ?? c.grid,
      cells: end?.cells ?? c.cells,
      rng: c.rng,
      score: end?.score ?? c.score,
      movesLeft: end?.movesLeft ?? c.movesLeft,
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
  const finish = useCallback((reached: boolean) => {
    const c = state.current;
    // Sense cap estrella (sense arribar a l'objectiu) no es passa mai de nivell.
    const won = reached && starsFor(c.score, c.target) >= 1;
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
    // Cada nivell superat dona tantes ajudes com estrelles (repetint-lo, només per les estrelles noves).
    if (won) {
      const earned = starsFor(c.score, c.target);
      const prize = levelPrize(c.level, earned, readStars()[c.level] ?? 0, readHelps());
      setLevelStars(recordStars(c.level, earned));
      if (prize.length) setHelps(gainHelps(prize));
      setWon(prize);
    } else setWon([]);
    const before = readProgress();
    // La ratxa només compta els nivells nous (repetir-ne un de fet no la toca).
    if (c.level >= before.level) setMarks(recordStreak(won));
    const next = afterLevel(before, won, c.score, c.level, starsFor(c.score, c.target));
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
    [render, later, state],
  );

  /**
   * Anima el resultat d'una jugada (o d'una ajuda) a poc a poc: l'intercanvi
   * (el dau roda), el motiu de cada pas parpellejant, el raig que recorre cada
   * línia que s'esborra (i després el perpendicular de cada dau), les peces
   * que esclaten una rere l'altra i les noves que cauen. Cada cosa amb el seu so.
   */
  const animate = useCallback(
    (result: MoveResult, swap: { a: Pos; b: Pos; kind: string; pa: Piece; pb: Piece; grid: Grid } | null) => {
      const c = state.current;
      const mask = c.layout.mask;
      c.tool = null;
      c.selected = null;
      c.hint = null;
      c.phase = 'animating';
      c.stats = { ...c.stats, bestMove: Math.max(c.stats.bestMove, result.points) };
      pending.current = {
        grid: result.grid,
        cells: result.cells ?? c.cells,
        movesLeft: Math.max(0, c.movesLeft + result.moves),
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
      let at = 0;

      if (swap) {
        const { a, b, kind, pa, pb } = swap;
        // 1. L'intercanvi: les fitxes llisquen; el dau roda i canvia de cara; dos daus xoquen.
        const dx = b.col - a.col;
        const dy = b.row - a.row;
        // En l'intercanvi lliure el dau no roda: llisca.
        const next = (p: Piece) => (p.kind === 'die' && kind !== 'lliure' ? { from: p.face, to: (p.face % facesOf(p)) + 1 } : undefined);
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
        // Un intercanvi entre els dos portals (no són veïnes).
        if (Math.abs(dx) + Math.abs(dy) !== 1) ELEMENT_SFX.portal(0);
        render();
        at = SWAP_MS * pace;
        later(() => {
          c.moving = new Map();
          c.grid = swap.grid;
          render();
        }, at);
        at += 30;
      }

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
          const extra = [
            step.moves && step.moves > 0 && `+${step.moves} moviments`,
            step.label,
          ].filter(Boolean);
          c.banner = step.star
            ? `★ +${fmt(step.points)} · Estrella de Nadal`
            : step.points > 0
              ? `+${fmt(step.points)}${step.multiplier > 1 ? ` · ×${fmtMult(step.multiplier)}` : ''}${
                  step.dice > 0 ? ` · ${step.dice === 1 ? '1 dau' : `${step.dice} daus`}` : ''
                }${step.construction ? ' · creu!' : ''}${extra.length ? ` · ${extra.join(' · ')}` : ''}`
              : extra.length
                ? extra.join(' · ')
                : null;
          for (const l of c.lines) sfx.ray(l.delay / 1000);
          const dice = new Set(step.diceAt.map(key));
          for (const [k, d] of c.clearing) (dice.has(k) ? sfx.boom : sfx.pop)(d / 1000);
          if (step.construction) sfx.cross(0);
          // Cada element que s'activa en aquest pas sona a la seva manera.
          playElements(step.events, 0.05);
          c.burst = Boolean(step.star);
          c.burstAt = (timeline.starAt ?? 0) * speed;
          render();
        }, at);
        at += timeline.total * speed + 60;

        // 4. Les peces cauen i els punts se sumen.
        later(() => {
          const before = new Set(c.grid.flatMap((row) => row.flatMap((p) => (p ? [p.id] : []))));
          const starsBefore = starsFor(c.score, c.target);
          c.clearing = new Map();
          c.lines = [];
          c.burst = false;
          c.grid = step.grid;
          if (step.cells) c.cells = step.cells;
          if (step.moves) c.movesLeft = Math.max(0, c.movesLeft + step.moves);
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
        c.cells = pending.current?.cells ?? c.cells;
        c.movesLeft = pending.current?.movesLeft ?? c.movesLeft;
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
        else {
          if (c.movesLeft <= 3) sfxMore.alerta(c.movesLeft);
          persist();
        }
        render();
      }, at);
    },
    [render, finish, persist, later, state],
  );

  /** Fa una jugada: l'intercanvi de dues peces veïnes i tot el que en surt. */
  const play = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      if (c.phase !== 'playing') return;
      const mask = c.layout.mask;
      const kind = moveKind(c.grid, a, b, mask, c.cells);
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
      const result = playMove(c.grid, a, b, c.rng, spawnOf(c));
      c.movesLeft -= 1;
      animate(result, { a, b, kind, pa, pb, grid: kind === 'dice' ? c.grid : swapped(c.grid, a, b) });
    },
    [render, refuse, animate],
  );

  /** Prepara un nivell (per defecte, el que toca): la seva forma, amb una distribució nova de peces. */
  const prepare = useCallback(
    (level?: number) => {
      clearTimers();
      pending.current = null;
      cancelSwipe();
      clearGame();
      setHelp(false);
      const p = readProgress();
      state.current = newGame(p, level ?? p.level);
      render();
    },
    [render, clearTimers, state],
  );

  /** Començar de zero: s'esborra tot i es torna al nivell 1. */
  const startOver = useCallback(() => {
    resetAll();
    setSound(soundOn());
    setConfirmReset(false);
    setProgress(readProgress());
    setLevelStars({});
    setCelebrate(null);
    setHelps(readHelps());
    setSeen(readSeen());
    setOpenedChests(readOpenedChests());
    setMarks(readMarks());
    prepare(1);
    setView('mapa');
  }, [prepare]);

  /** Mostra la partida real, sense substituir ni esborrar la que ja es tenia.
   * Només es crea un tauler si es tria un altre nivell; el mateix es reutilitza
   * en prémer Juga, fins i tot si el generador ha necessitat una forma de reserva. */
  const openLevel = (level: number) => {
    const p = readProgress();
    if (level > p.level || level > openLevels(p.level, new Date())) {
      sfx.refuse();
      return;
    }
    const c = state.current;
    setCard(null);
    setPreview(c.level === level && (c.phase === 'paused' || c.phase === 'ready') ? c : newGame(p, level));
    sfx.select();
  };

  const closePreview = () => {
    previewDialog.current?.close();
    setCard(null);
    setPreview(null);
  };

  /** Tornar al camí: la partida es desa i queda en pausa. */
  const toMap = useCallback(() => {
    const c = state.current;
    if (c.phase === 'playing' || c.phase === 'animating') {
      persist();
      c.phase = 'paused';
      c.restored = true;
      c.selected = null;
    }
    startAfterIntro.current = false;
    setHelp(false);
    setView('mapa');
  }, [persist]);

  /** Després de superar un nivell: al camí, amb les estrelles noves i el personatge que avança. */
  const continueOnMap = useCallback(() => {
    const c = state.current;
    setCelebrate(c.level === progress.level - 1 ? { level: c.level, stars: starsFor(c.score, c.target) } : null);
    prepare(progress.level);
    setView('mapa');
  }, [prepare, progress.level]);

  const start = useCallback(() => {
    const c = state.current;
    if (c.phase !== 'ready') return;
    c.phase = 'playing';
    sfx.start();
    if (c.layout.intro) sfxMore.novetat();
    else if (c.layout.slot === 0 && c.layout.level > 1) sfxMore.tema();
    persist();
    render();
  }, [render, persist]);

  const resume = useCallback(() => {
    state.current.phase = 'playing';
    state.current.restored = false;
    sfx.start();
    render();
  }, [render]);

  const playPreview = () => {
    if (!preview) return;
    const p = readProgress();
    if (preview.level > p.level || preview.level > openLevels(p.level, new Date())) {
      closePreview();
      sfx.refuse();
      return;
    }
    if (preview !== state.current) {
      clearTimers();
      pending.current = null;
      cancelSwipe();
      clearGame();
      state.current = preview;
    }
    setCelebrate(null);
    setHelp(false);
    closePreview();
    setView('joc');
    startAfterIntro.current = false;
    if (preview.phase === 'paused') resume();
    else if (preview.layout.elements.every(id => seen.has(id))) start();
    // Si hi ha elements nous, les explicacions segueixen abans de la partida.
    // En tancar l'última, es comença automàticament (sense una segona entrada).
    else {
      startAfterIntro.current = true;
      render();
    }
  };

  /** Una pista, només si es demana i en queden: primer les del nivell i després les guardades. */
  const askHint = () => {
    const c = state.current;
    if (c.phase !== 'playing' || c.hint || c.hintsLeft + readHelps().pista <= 0) return;
    const moves = scoringMoves(c.grid, c.layout.mask, c.cells);
    if (!moves.length) return;
    c.hint = moves[Math.floor(Math.random() * moves.length)]!;
    if (c.hintsLeft > 0) c.hintsLeft -= 1;
    else setHelps(spendHelp('pista'));
    sfx.hint();
    persist();
    render();
  };

  /** Tria una ajuda: el martell i l'intercanvi esperen que toquis el tauler; +3 moviments i fitxes noves, al moment. */
  const pickHelp = (id: HelpId) => {
    const c = state.current;
    if (c.phase !== 'playing') return;
    if ((id === 'martell' || id === 'canvi') && c.tool === id) {
      c.tool = null;
      c.selected = null;
      render();
      return;
    }
    if (helps[id] <= 0) {
      sfx.refuse();
      return;
    }
    if (id === 'moviments') {
      setHelps(spendHelp(id));
      c.movesLeft += EXTRA_MOVES;
      c.banner = `+${EXTRA_MOVES} moviments`;
      sfxMore.ajuda();
      persist();
      render();
      later(() => {
        if (c.banner === `+${EXTRA_MOVES} moviments`) c.banner = null;
        render();
      }, 1400);
      return;
    }
    if (id === 'noves') {
      // Les fitxes normals que es poden moure es tornen a sortejar; la resta (gel, neu, fixes, especials) es queda.
      const next = renewTiles(c.grid, c.rng, spawnOf(c));
      if (!next) {
        sfx.refuse();
        return;
      }
      setHelps(spendHelp(id));
      c.grid = next;
      c.hint = null;
      c.selected = null;
      c.tool = null;
      c.banner = 'Fitxes noves';
      sfxMore.ajuda();
      persist();
      render();
      later(() => {
        if (c.banner === 'Fitxes noves') c.banner = null;
        render();
      }, 1400);
      return;
    }
    c.tool = id;
    c.selected = null;
    c.hint = null;
    sfx.select();
    render();
  };

  /** El martell o l'intercanvi lliure sobre el tauler. */
  const applyTool = (pos: Pos) => {
    const c = state.current;
    if (c.tool === 'martell') {
      if (!canHammer(c.grid[pos.row]?.[pos.col])) {
        sfx.refuse();
        return;
      }
      setHelps(spendHelp('martell'));
      sfxMore.ajuda();
      animate(hammer(c.grid, pos, c.rng, spawnOf(c)), null);
      return;
    }
    const sel = c.selected;
    if (sel && sel.row === pos.row && sel.col === pos.col) {
      c.selected = null;
      render();
      return;
    }
    // Només es canvia amb una de les fitxes marcades en blanc; tocar-ne una altra que es pugui moure la tria.
    const targets = sel ? freeSwapTargets(c.grid, sel, c.layout.mask, c.cells) : [];
    if (!sel || !targets.some((t) => t.row === pos.row && t.col === pos.col)) {
      if (!canSwap(c.grid[pos.row]?.[pos.col], c.cells[pos.row]?.[pos.col])) {
        sfx.refuse();
        return;
      }
      c.selected = pos;
      sfx.select();
      render();
      return;
    }
    const result = freeSwap(c.grid, sel, pos, c.rng, spawnOf(c));
    if (!result.used) {
      refuse(sel, pos);
      return;
    }
    const pa = c.grid[sel.row]![sel.col]!;
    const pb = c.grid[pos.row]![pos.col]!;
    const grid = c.grid.map((row) => [...row]);
    grid[sel.row]![sel.col] = pb;
    grid[pos.row]![pos.col] = pa;
    setHelps(spendHelp('canvi'));
    sfxMore.ajuda();
    animate(result, { a: sel, b: pos, kind: 'lliure', pa, pb, grid });
  };

  // La nadala sona al camí i a les partides mentre és Nadal (es pot silenciar).
  useEffect(() => {
    if (!christmas || !music) return;
    startCarol();
    return () => stopCarol();
  }, [christmas, music]);
  const toggleMusic = () => {
    setMusicOn(!music);
    setMusic(!music);
  };

  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
    if (!sound) sfx.select();
  };

  /* El regal del dia: la primera vegada que s'obre el camí cada dia, una ajuda. */
  // Amb el compte, després d'ajuntar-hi el progrés: el regal es dona sobre les ajudes bones.
  useEffect(() => {
    if (view !== 'mapa' || !cloudReady) return;
    const id = dailyGift(new Date());
    if (id) {
      setGift(id);
      setHelps(readHelps());
      sfxMore.regal();
    }
  }, [view, cloudReady]);

  /*
   * El temps jugat: només mentre es juga un nivell i l'app es veu. Es va
   * sumant cada 10 s (un salt més llarg vol dir que el mòbil s'ha adormit).
   */
  const playing = view === 'joc' && (s.phase === 'playing' || s.phase === 'animating');
  useEffect(() => {
    if (!playing) return;
    let last = Date.now();
    const add = () => {
      const now = Date.now();
      const gap = now - last;
      last = now;
      if (document.visibilityState === 'visible' && gap > 0 && gap < 30_000) addPlayTime(gap);
    };
    const tick = setInterval(add, 10_000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') add();
      else last = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      add();
      setMarks(readMarks());
    };
  }, [playing]);

  /* Mentre es juga, i a la pantalla final, una publicació nova no recarrega la pàgina. */
  const inGame = view === 'joc' && s.phase !== 'ready';
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);

  /* En amagar la pàgina o sortir, es desa la partida; res no queda corrent ni sonant. */
  useEffect(() => {
    const onHide = () => persist();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      clearTimers();
      onHide();
      pending.current = null;
      cancelSwipe();
      stopAll();
    };
  }, [persist, clearTimers]);

  /* Un toc: tria la fitxa, o juga la triada amb la veïna; amb una eina, l'aplica. Els buits no responen. */
  const tapCell = (pos: Pos) => {
    const c = state.current;
    if (c.phase !== 'playing') return;
    if (c.tool) {
      applyTool(pos);
      return;
    }
    const sel = c.selected;
    if (sel && linked(sel, pos, c.cells)) {
      play(sel, pos);
    } else {
      c.selected = sel && sel.row === pos.row && sel.col === pos.col ? null : pos;
      if (c.selected) sfx.select();
      render();
    }
  };

  const mask = s.layout.mask;
  /** La mida de la vista: 8×8 (9×9 només per a les partides d'abans). Les peces sempre fan la mateixa mida dins d'un tauler. */
  const size = maskSize(mask);
  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  /** Amb l'intercanvi lliure i una fitxa triada: les fitxes amb què es pot canviar (marc blanc). */
  const swapKeys = new Set(s.tool === 'canvi' && s.selected ? freeSwapTargets(s.grid, s.selected, mask, s.cells).map(key) : []);
  /** Quiet i sense eina: les fitxes de totes les jugades que combinen brillen una mica més (gairebé no es nota). */
  const viableKeys = useMemo(
    () =>
      new Set(
        s.phase === 'playing' && !s.tool
          ? scoringMoves(s.grid, mask, s.cells)
              .filter(([a, b]) => moveKind(s.grid, a, b, mask, s.cells) === 'match')
              .flatMap(([a, b]) => [key(a), key(b)])
          : [],
      ),
    [s.phase, s.tool, s.grid, s.cells, mask],
  );
  /** Sense eina i amb una fitxa triada: les veïnes que hi combinen, i quantes línies fa cada jugada (les dobles porten «×2»). */
  const comboLinesAt = new Map(
    !s.tool && s.selected && s.phase === 'playing' ? comboTargets(s.grid, s.selected, mask, s.cells).map(({ pos, lines }) => [key(pos), lines] as const) : [],
  );
  const maxScore = s.target * STAR_FACTORS[2];
  const progressPct = Math.min(100, (s.score / Math.max(1, maxScore)) * 100);
  const stars = starsFor(s.score, s.target);
  const title = `Nivell ${s.level} · ${s.layout.name}`;
  const ended = s.phase === 'won' || s.phase === 'lost';
  /* El nivell que ve després d'una victòria (el que toca jugar ara) i la seva forma. */
  const nextLevel = progress.level;
  const nextLayout = s.phase === 'won' ? levelLayout(nextLevel) : null;
  const scene = sceneFor(s.layout.level);
  /** La presentació que toca: el primer element del nivell que encara no s'ha presentat. */
  const introId = s.phase === 'ready' ? (s.layout.elements.find((id) => !seen.has(id)) ?? null) : null;
  const introLeft = s.phase === 'ready' ? s.layout.elements.filter((id) => !seen.has(id)).length : 0;
  const closeIntro = () => {
    if (!introId) return;
    markSeen([introId]);
    const updated = readSeen();
    setSeen(updated);
    sfx.select();
    if (startAfterIntro.current && s.layout.elements.every(id => updated.has(id))) {
      startAfterIntro.current = false;
      start();
    }
  };

  if (view === 'mapa') {
    return (
      <section className="remicrack rc-vista-mapa" data-no-app-swipe>
        <RemiCrackMapa
          light={light}
          current={progress.level}
          open={openLevels(progress.level, new Date())}
          stars={levelStars}
          record={progress.best}
          marks={marks}
          celebrate={celebrate}
          helps={helps}
          gift={gift ? HELP_INFO[gift].name : null}
          onGiftSeen={() => setGift(null)}
          sound={sound}
          onToggleSound={toggleSound}
          music={christmas ? music : null}
          onToggleMusic={toggleMusic}
          onElement={(id) => {
            setCard(id);
            sfx.select();
          }}
          onPlay={openLevel}
          onHome={onHome}
          onLocked={() => sfx.refuse()}
          openedChests={openedChests}
          onChest={(c) => {
            // Un cofre només s'obre una vegada: queda marcat en obrir-lo.
            setOpenedChests(markChestOpened(c.block));
            setChest(c);
          }}
        />
        {chest && <RemiCrackCofre chest={chest} onPrize={(id) => setHelps(gainHelp(id))} onClose={() => setChest(null)} />}
        {card && !preview && (
          <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={ELEMENTS[card].name} onClick={() => setCard(null)}>
            <div className="rc-targeta rc-targeta-presentacio" onClick={(e) => e.stopPropagation()}>
              <ElementCard id={card} />
              <button type="button" className="rc-boto-gran" onClick={() => setCard(null)}>
                Tanca
              </button>
            </div>
          </div>
        )}
        {preview && (
          <dialog ref={previewDialog} className="rc-dialog-nivell rcn-dialog"
            data-nivell-tema={themeOf(preview.layout.chapter)}
            style={{ '--rc-nivell-accent': THEMES[themeOf(preview.layout.chapter)].accent } as React.CSSProperties}
            aria-label={card ? ELEMENTS[card].name : `Nivell ${preview.level} · ${preview.layout.name}`}
            onCancel={e => { e.preventDefault(); if (card) setCard(null); else closePreview(); }}>
            {card ? (
              <div className="rc-nivell-interior rc-nivell-element">
                <ElementCard id={card} />
                <button type="button" className="rc-nivell-juga" onClick={() => setCard(null)}>Tanca</button>
              </div>
            ) : (
              <RemiCrackNivell
                info={{
                  level: preview.level,
                  layout: preview.layout,
                  target: preview.target,
                  movesLeft: preview.movesLeft,
                  score: preview.score,
                  paused: preview.phase === 'paused',
                  rhythm: preview.rhythm,
                  showRhythm: preview.level >= progress.level,
                  hintsLeft: preview.hintsLeft,
                  done: preview.level < progress.level,
                  bestStars: levelStars[preview.level] ?? 0,
                }}
                helps={helps}
                onClose={closePreview}
                onPlay={playPreview}
                onRestart={() => setPreview(newGame(readProgress(), preview.level))}
                onElement={setCard}
              />
            )}
          </dialog>
        )}
        {portada && <RemiCrackEntrada onDone={() => setPortada(false)} />}
      </section>
    );
  }

  return (
    <section
      className="remicrack"
      data-no-app-swipe
      data-tema={scene.theme}
      style={{ '--rc-n': size, ...scene.vars } as React.CSSProperties}
    >
      {/* El fons: un tema per capítol i una escena diferent a cada nivell. */}
      <RemiCrackFons level={s.layout.level} light={light} />

      <div className="rc-columna">
        {/* A dalt de tot, tots els tipus de fitxes especials (per Nadal, la bombeta i l'estrella); en tocar-les, s'expliquen. */}
        <div className="rc-especials" role="group" aria-label="Fitxes especials">
          {specialTiles(christmas).map((id) => (
            <button key={id} type="button" className="rc-especials-boto" aria-label={`${ELEMENTS[id].name}: com funciona`} title={ELEMENTS[id].name} onClick={() => setCard(id)}>
              <ElementSample id={id} />
            </button>
          ))}
        </div>
        <header className="rc-cap">
          <button type="button" className="rc-boto-rodo" aria-label="Camí" onClick={toMap}>
            <BackIcon />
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
            <HelpIcon />
          </button>
          {christmas && (
            <button type="button" className="rc-boto-rodo rc-so" aria-label="Música de Nadal" aria-pressed={music} onClick={toggleMusic}>
              <MusicIcon off={!music} />
            </button>
          )}
          <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={toggleSound}>
            <SpeakerIcon off={!sound} />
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

        <div
          className="remicrack-embolcall"
          data-cadena={s.chain > 1 ? Math.min(s.chain, 6) : undefined}
          data-estrella={s.burst ? '' : undefined}
          data-eina={s.tool ?? undefined}
          style={s.burst ? ({ '--rc-estrella-retard': `${s.burstAt ?? 0}ms` } as React.CSSProperties) : undefined}
        >
          <Safata mask={mask} size={size} />
          <div
            className="remicrack-tauler"
            role="grid"
            aria-label={`Tauler: ${s.layout.name}`}
            {...swipeHandlers}
          >
            {s.grid.slice(0, size).map((row, r) =>
              row.slice(0, size).map((piece, c) => {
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
                  swapKeys.has(k) && 'canviable',
                  comboLinesAt.has(k) && 'combina',
                  viableKeys.has(k) && 'viable',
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
                    aria-label={label(piece, s.cells[r]![c])}
                    aria-selected={sel}
                    data-doble={(comboLinesAt.get(k) ?? 0) >= 2 ? `×${fmtMult(lineMultiplier(comboLinesAt.get(k)!))}` : undefined}
                  >
                    {/* El dau que roda en 3D; en mode lleuger, només llisca. */}
                    {piece &&
                      (motion?.roll && !light ? (
                        <RollingDie from={motion.roll.from} to={motion.roll.to} dx={motion.dx} dy={motion.dy} />
                      ) : (
                        <PieceView piece={piece} />
                      ))}
                  </div>
                );
              }),
            )}
            {/* Les caselles especials, damunt de les peces (no reben tocs). */}
            {s.cells.slice(0, size).flatMap((row, r) =>
              row.slice(0, size).flatMap((cell, c) =>
                cell && mask[r]![c]
                  ? [
                      <span
                        key={`casella-${r},${c}`}
                        className={`rc-casella rc-casella-${cell.kind}`}
                        data-n={cell.kind === 'font' ? 4 - (cell.n ?? 0) : undefined}
                        style={
                          {
                            top: `calc(var(--rc-marge) + var(--rc-cel) * ${r})`,
                            left: `calc(var(--rc-marge) + var(--rc-cel) * ${c})`,
                          } as React.CSSProperties
                        }
                        aria-hidden="true"
                      />,
                    ]
                  : [],
              ),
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
            <div
              className={s.banner.startsWith('★') ? 'remicrack-punts rc-estrella-punts' : s.chain > 1 ? 'remicrack-punts rc-cadena' : 'remicrack-punts'}
              key={s.banner + s.score}
            >
              {s.banner}
            </div>
          )}

          {introId && !help && (
            <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={`Element nou: ${ELEMENTS[introId].name}`}>
              <div className="rc-targeta rc-targeta-presentacio">
                <ElementCard id={introId} isNew />
                <button type="button" className="rc-boto-gran" onClick={closeIntro}>
                  {introLeft > 1 ? `Entesos · en queden ${introLeft - 1}` : 'Entesos'}
                </button>
              </div>
            </div>
          )}
          {card && !help && !introId && (
            <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={ELEMENTS[card].name} onClick={() => setCard(null)}>
              <div className="rc-targeta rc-targeta-presentacio" onClick={(e) => e.stopPropagation()}>
                <ElementCard id={card} />
                <button type="button" className="rc-boto-gran" onClick={() => setCard(null)}>
                  Tanca
                </button>
              </div>
            </div>
          )}
          {s.phase === 'ready' && !help && !introId && !card && (
            <div className="remicrack-capa rc-capa-entrada">
              <div className={s.layout.elements.length ? 'rc-targeta rc-amb-elements' : 'rc-targeta'}>
                <p className="rc-capitol-nom">
                  Capítol {s.layout.chapter} · {chapterName(s.layout.chapter)}
                </p>
                <h3>{title}</h3>
                {s.rhythm !== 'normal' && s.level >= progress.level && (
                  <p className={`rc-ritme rc-ritme-${s.rhythm}`}>
                    {s.rhythm === 'dificil' ? <FlameIcon /> : <LeafIcon />}
                    {s.rhythm === 'dificil' ? 'Nivell difícil' : 'Nivell de descans'}
                  </p>
                )}
                {!s.layout.elements.length && <Capitol level={s.level} />}
                <Silueta mask={mask} />
                <ElementList ids={s.layout.elements} intro={s.layout.intro} onOpen={setCard} />
                <p className="rc-entrada-objectiu">
                  Fes <strong>{fmt(s.target)} punts</strong> en <strong>{s.moves} moviments</strong>
                </p>
                <p className="small">
                  Fitxes de l’1 al {s.layout.numbers} ·{' '}
                  {s.levelHints > 0 ? (s.levelHints === 1 ? '1 pista' : `${s.levelHints} pistes`) : 'sense pistes'}
                  {helps.pista > 0 ? ` (+${helps.pista} ${helps.pista === 1 ? 'guardada' : 'guardades'})` : ''}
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
              <div className="rc-final">
                <EstrellesFinal stars={s.phase === 'won' ? stars : 0} />
                {s.phase === 'won' && (
                  <div className="rc-final-premi" role="group" aria-label="Ajudes guanyades">
                    <p>
                      {won.length === 0
                        ? 'Aquest cop no hi ha ajudes noves (ja tenies aquestes estrelles)'
                        : won.length === 1
                          ? 'Has guanyat una ajuda'
                          : `Has guanyat ${won.length} ajudes`}
                    </p>
                    {won.length > 0 && (
                      <ul>
                        {won.map((id, i) => (
                          <li key={id} data-ajuda={id} style={{ '--i': i } as React.CSSProperties}>
                            <span className="rc-final-premi-cercle">
                              <RemiCrackHelpIcon id={id} />
                              <b>+1</b>
                            </span>
                            <span>{HELP_INFO[id].name}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                <div className="rc-final-botons">
                  {s.phase === 'won' && nextLayout && (
                    <button type="button" className="rc-boto-gran rc-seguent" onClick={continueOnMap}>
                      <Silueta mask={nextLayout.mask} className="rc-silueta-boto" />
                      <span>Camí: nivell {nextLevel}</span>
                      <NextIcon />
                    </button>
                  )}
                  {s.phase === 'lost' && (
                    <button type="button" className="rc-boto-gran rc-boto-blanc" onClick={toMap}>
                      <BackIcon />
                      Camí
                    </button>
                  )}
                  <button
                    type="button"
                    className={s.phase === 'won' ? 'rc-boto-gran rc-repeteix rc-boto-blanc' : 'rc-boto-gran rc-repeteix'}
                    onClick={() => prepare(s.level)}
                  >
                    <ReplayIcon />
                    Torna a jugar
                  </button>
                </div>
              </div>
            </div>
          )}
          {help && (
            <div className="remicrack-capa rc-capa-ajuda" role="dialog" aria-label="Com es juga">
              <div className="rc-targeta rc-ajuda">
                <h3>Com es juga</h3>
                <Regles target={s.target} moves={s.moves} numbers={s.layout.numbers} />
                <h4>Ajudes</h4>
                <ul className="rc-ajudes-llista">
                  <li>
                    <RemiCrackHelpIcon id="martell" />
                    <span>
                      <strong>Fitxa fora</strong> treu la peça que toquis (la fitxa sencera, encara que tingui gel o cadena). No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="canvi" />
                    <span>
                      <strong>Intercanvi lliure</strong>: canvia dues peces veïnes encara que no combinin. No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="moviments" />
                    <span>
                      <strong>+{EXTRA_MOVES} moviments</strong> per a aquest nivell.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="noves" />
                    <span>
                      <strong>Fitxes noves</strong>: les fitxes normals que es poden moure es tornen a repartir. Les especials, els daus, el gel, la
                      neu i les que no es poden moure es queden on són. No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="pista" />
                    <span>
                      <strong>Pista</strong> marca una jugada que fa punts. Cada nivell en porta algunes (menys com més difícil); quan
                      s’acaben, es gasten les guardades.
                    </span>
                  </li>
                </ul>
                <p className="small">
                  En comences amb dues de cada. Cada dia, en obrir el camí, te’n regalen una. Cada nivell superat en dona
                  tantes com estrelles (★ una, ★★ dues, ★★★ tres), i poden ser pistes; repetint-lo, només per les estrelles
                  noves. També en surten dels cofres del camí. Pistes guardades, en comences sense cap.
                </p>
                {s.layout.elements.length > 0 && (
                  <>
                    <h4>En aquest nivell</h4>
                    {s.layout.elements.map((id) => (
                      <ElementCard key={id} id={id} />
                    ))}
                  </>
                )}
                {[...seen].some((id) => id in ELEMENTS && !s.layout.elements.includes(id as ElementId)) && (
                  <>
                    <h4>Altres elements que ja coneixes</h4>
                    <ElementList
                      ids={(Object.keys(ELEMENTS) as ElementId[]).filter((id) => seen.has(id) && !s.layout.elements.includes(id))}
                      intro={null}
                      onOpen={(id) => {
                        setHelp(false);
                        setCard(id);
                      }}
                    />
                  </>
                )}
                {cloud && <CompteNuvol cloud={cloud} />}
                <button type="button" className="rc-boto-gran" onClick={() => setHelp(false)}>
                  Entesos
                </button>
                {confirmReset ? (
                  <div className="rc-zero" role="group" aria-label="Començar de zero">
                    <p>S’esborrarà tot: el nivell, la dificultat, el rècord, les ajudes i la partida. Segur?</p>
                    <div className="row remicrack-capa-botons">
                      <button type="button" className="rc-boto-perill" onClick={startOver}>
                        Sí, esborra-ho tot
                      </button>
                      <button type="button" className="secondary" onClick={() => setConfirmReset(false)}>
                        No
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="rc-zero-boto" onClick={() => setConfirmReset(true)}>
                    <ResetIcon />
                    Començar de zero
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {s.tool && (
          // L'ajuda s'aplica directament al tauler: l'explicació només la llegeixen els lectors de pantalla.
          <p className="rc-amagat" role="status">
            {HELP_INFO[s.tool].text}
          </p>
        )}
        <div className="rc-ajudes" role="group" aria-label="Ajudes">
          {HELP_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={s.tool === id ? 'rc-ajuda-boto activa' : 'rc-ajuda-boto'}
              data-ajuda={id}
              aria-label={`${HELP_INFO[id].name} (${helps[id] === 1 ? 'en queda 1' : `en queden ${helps[id]}`})`}
              aria-pressed={id === 'moviments' || id === 'noves' ? undefined : s.tool === id}
              disabled={s.phase !== 'playing' || (helps[id] <= 0 && s.tool !== id)}
              onClick={() => pickHelp(id)}
            >
              <span className="rc-ajuda-emblema"><RemiCrackHelpIcon id={id} /></span>
              <span className="rc-ajuda-nom">{HELP_INFO[id].short}</span>
              <span className="rc-ajuda-quantes">{helps[id]}</span>
            </button>
          ))}
          <button
            type="button"
            className="rc-ajuda-boto rc-pista"
            data-ajuda="pista"
            onClick={askHint}
            aria-label={
              hintsTotal > 0
                ? `Pista (${hintsTotal === 1 ? 'en queda 1' : `en queden ${hintsTotal}`})`
                : s.levelHints === 0
                  ? 'Sense pistes'
                  : 'No queden pistes'
            }
            disabled={s.phase !== 'playing' || hintsTotal <= 0 || s.hint !== null}
          >
            <span className="rc-ajuda-emblema"><RemiCrackHelpIcon id="pista" /></span>
            <span className="rc-ajuda-nom">Pista</span>
            <span className="rc-ajuda-quantes">{hintsTotal}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

/** A «Com es juga»: el progrés al compte de Google (o el botó per entrar-hi). */
function CompteNuvol({ cloud }: { cloud: CloudHandle }) {
  // Safari a l'iPhone només obre la finestra de Google si Firebase ja és carregat en tocar.
  useEffect(() => preloadFirebase(), []);
  if (cloud.checking) return null;
  if (cloud.user)
    return (
      <p className="rc-nuvol small" role="status">
        Progrés desat al teu compte de Google: el nivell, les ajudes, les estrelles i els cofres es recuperen en qualsevol aparell.
      </p>
    );
  return (
    <div className="rc-nuvol">
      <p className="small">Entra amb Google i el nivell i les ajudes es desaran al teu compte, per no perdre’ls si canvies de mòbil.</p>
      <button type="button" className="rc-zero-boto" onClick={cloud.signIn}>
        Entra amb Google
      </button>
      {cloud.error && (
        <p className="small" role="alert">
          {cloud.error}
        </p>
      )}
    </div>
  );
}
