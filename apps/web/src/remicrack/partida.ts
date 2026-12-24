import type { TileColor } from '@remigi/core';
import {
  SIZE,
  cascadeShare,
  createRng,
  nextRandom,
  giftJokers,
  isActive,
  starsFor,
  generatorStats,
  emptyCells,
  type Cells,
  type ClearStep,
  type Grid,
  type Mask,
  type MoveResult,
  type Pos,
  type Rng,
  type StarKind,
} from './remicrack';
import { ELEMENTS, SEASON_ELEMENTS, dicedAsBulbs, isSeasonElement, seasonOfPieces, spawnExtras, withCover, withMonthly, withSeason, type ElementId, type SeasonId } from './elements';
import { type FestaId, festaForLevel, readFestaMark, writeFestaMark } from './festes';
import { movesFor, levelParams, objectiveShare, type Progress, type Rhythm } from './dificultat';
import { OBJECTIVE_POINTS, levelObjective, moveProgress, starsWithObjective, type Objective } from './objectius';
import { dealRack, hasRack, type Rack } from './faristol';
import {
  CHAIN_HELP_BOOST,
  NO_STATS,
  loadGame,
  readStars,
  replayOf,
  type GameStats,
  type SavedGame,
} from './desat';
import { readImpuls, type Impuls } from './impuls';
import { ambNovetats } from './quinzena';
import {
  GENERATOR_VERSION,
  createLevelBoard,
  legacyLayout,
  generatorVersionAt,
  levelLayout,
  type Layout,
} from './nivells';

import {
  packCells,
  packGrid,
} from './historial';

/**
 * La partida del RemiCrack, sense pantalla: l'estat, com es crea una partida nova
 * (o es recupera la desada), els tempos de les animacions i el que es desa a
 * l'historial. La pantalla (`screens/RemiCrackScreen.tsx`) ho fa servir.
 */
/**
 * El nivell s'acaba en gastar tots els moviments, o abans si s'arriba a les 3
 * estrelles (llavors cada moviment que queda suma 100). Arribar a l'objectiu
 * no l'acaba: es continua jugant per a més estrelles.
 */
export type Phase = 'ready' | 'paused' | 'playing' | 'animating' | 'won' | 'lost';

/** Com es mou una peça en l'intercanvi: cap a on (en caselles) i, si és un dau, quina cara roda. */
export interface Motion {
  dx: number;
  dy: number;
  roll?: { from: number; to: number };
  /** Dos daus que xoquen (van fins a mig camí i tornen). */
  clash?: boolean;
}

/** Una línia que s'esborra: d'on surt el raig (la casella de la combinació o del dau) i quan. */
/** L'esclat de llum d'una bombeta, del seu color. */
export interface Blast {
  id: string;
  pos: Pos;
  color: TileColor;
  delay: number;
  /** La llufa (al gener) s'enganxa a les fitxes del seu color de la fila i la columna; la bombeta esclata en llum. */
  kind?: 'llufa' | 'confeti';
  /** Les fitxes on va a parar cada llufa que vola (les del seu color de la seva fila i la seva columna). */
  hooks?: Pos[];
}

export interface Ray {
  id: string;
  delay: number;
  /** La casella de la línia d'on surt el raig (cap als dos costats). */
  origin: number;
  /** El raig perpendicular d'un dau. */
  byDie: boolean;
}

export interface State {
  phase: Phase;
  difficultyStep?: number;
  /** L'impuls d'aquest intent (`impuls.ts`): una «Cadenes potenciades» de regal o comodins de regal. */
  impuls?: Impuls;
  /** Jugades que queden amb «Cadenes potenciades» (les cadenes valen el doble); 0 si no n'hi ha cap d'activa. */
  chainCharge: number;
  /** El nivell que es juga (pot ser un de ja superat, si es repeteix). */
  level: number;
  /**
   * Un tauler a l'atzar (els daus del camí, quan ja no queden nivells oberts):
   * la forma i la dificultat d'un dels últims nivells superats, però no compta
   * per al camí, no dona estrelles ni ajudes i no toca la ratxa ni l'impuls.
   */
  free?: boolean;
  /** El capítol de la quinzena (`quinzena.ts`): un tauler a l'atzar amb el paisatge d'aquest capítol. */
  quinzena?: number;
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
  /** Cops sobre peces que es queden al tauler. */
  impacts: Map<string, number>;
  /** Les caselles que esclaten, amb el retard de cadascuna (ms): el raig recorre la línia. */
  clearing: Map<string, number>;
  /** Les línies que s'esborren ara. */
  lines: Ray[];
  /** Les bombetes que esclaten ara. */
  blasts: Blast[];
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
  /** On és l'estrella que esclata (d'allà surt l'estrella gran) i quant dura, ja amb el ritme del pas. */
  burstPos?: Pos;
  burstMs?: number;
  /** Quina peça esclata: l'estrella de Nadal o el tortell de Reis. */
  burstKind?: StarKind;
  /** La partida a l'historial local (`remicrack/historial.ts`). */
  historyId?: string;
  /** La llavor de l'atzar amb què es va generar el tauler. */
  seed?: number;
  /** El temps actiu de decisió des de la jugada anterior (ms): sense animacions, menús ni l'app amagada. */
  activeMs: number;
  /** Els taulers d'inici que el generador ha fet per a aquesta partida i quants no han arribat a les jugades senzilles. */
  gen?: { taulers: number; taulersCurts: number };
  /** Les peces noves que el generador portava fetes en començar (per comptar les d'aquesta partida). */
  refillBase?: { refills: number; refillsShort: number };
  /** L'objectiu del Remigi del nivell (trios, escales, fitxes d'un color…), si en té: ★ és complir-lo. */
  objective?: Objective;
  /** Quant se n'ha fet. */
  objectiveDone: number;
  /** El faristol del jugador (des del nivell `RACK_FROM`, el primer). */
  rack?: Rack;
  /** La fitxa del faristol triada per baixar-la (0–2) o cap. */
  rackPick: number | null;
}

/** Les estrelles d'ara: amb objectiu, ★ és complir-lo i ★★ i ★★★ van pels punts. */
export const starsOf = (c: { score: number; target: number; objective?: Objective; objectiveDone: number }) =>
  starsWithObjective(starsFor(c.score, c.target), c.objective, c.objectiveDone);

/** La franja reflecteix les dues capes visibles, també després de cada cascada. */
export function specialTiles({ grid, cells, layout }: State) {
  const visible = new Set<ElementId>();
  let festa: FestaId | undefined;
  for (const [r, row] of grid.entries()) {
    for (const [c, p] of row.entries()) {
      if (!layout.mask[r]?.[c]) continue;
      const cell = cells[r]?.[c];
      if (cell) visible.add(cell.kind);
      if (!p) continue;
      if (p.kind === 'tile') {
        if (p.hidden) {
          visible.add('tapada');
          continue;
        }
        if (p.guard) visible.add(p.guard);
        const id = p.special;
        if (id === 'festa') festa = p.festa ?? layout.festa;
        else if (id) visible.add(id === 'fletxaH' || id === 'fletxaV' ? 'fletxa' : id);
      } else if (p.kind === 'die') {
        if (p.trucat) visible.add('trucat');
      } else if (p.kind === 'caixa' && p.hp === 2) visible.add('caixa2');
      else visible.add(p.kind === 'cadenat' ? 'clau' : p.kind);
    }
  }
  // Ordre estable encara que les fitxes canviïn de lloc.
  const ids = (Object.keys(ELEMENTS) as ElementId[]).filter(id => visible.has(id));
  return { ids, festa };
}
/** Quant dura l'intercanvi (i el dau que roda). */
export const SWAP_MS = 200;
/** Quant parpelleja el motiu: el primer pas, i els de reacció en cadena. */
export const MOTIU_MS = 500;
export const MOTIU_CHAIN_MS = 1000;
/** El ritme del parpelleig (igual que l'animació CSS `remicrack-motiu`). */
export const BLINK_MS = 500;
/** Retard entre peça i peça quan el raig recorre una línia. */
export const CELL_STEP_MS = 55;
/** Retard entre una línia i la següent (els daus en cadena). */
export const LINE_STEP_MS = 300;
/** Retard entre dues línies de combinacions del mateix pas. */
export const MATCH_LINE_STEP_MS = 120;
/** Quant dura l'explosió d'una peça. */
export const EXPLODE_MS = 680;
/**
 * L'estrella de Nadal: la pausa des que el raig la toca; quant triga a créixer fins als costats del tauler i a
 * encongir-se mentre es dissol; després, totes les peces esclaten alhora (amb un ressò d'anell a anell) i quant dura cada explosió.
 */
export const STAR_PAUSE_MS = 450;
export const STAR_GROW_MS = 700;
export const STAR_SHRINK_MS = 850;
export const STAR_RING_MS = 35;
export const STAR_EXPLODE_MS = 900;
/** La bombeta: la pausa des que es trenca fins que esclata, quan trenca les veïnes i quant dura l'esclat de llum. */
export const BULB_PAUSE_MS = 200;
/** Quant triga una llufa a volar d'una punta del tauler a l'altra (més a prop, menys). */
export const LLUFA_FLY_MS = 700;
export const BULB_RING_MS = 140;
export const BULB_MS = 900;
/** Quant triguen a caure les peces noves. */
export const FALL_MS = 520;
/** Cada quan es compta el temps de decisió. */
export const TICK_MS = 250;

export const key = ({ row, col }: Pos) => `${row},${col}`;
export const fmt = (n: number) => n.toLocaleString('ca');
export const fmtMult = (n: number) => n.toLocaleString('ca', { maximumFractionDigits: 1 });

/**
 * La forma d'un nivell amb la seva capa de neu o de glaç (alguns nivells) i
 * els elements de la temporada (per Nadal, les bombetes i l'estrella; al gener, les llufes i el tortell).
 */
export function seasonalLayout(level: number, version?: number): Layout {
  // Les formes noves de cada mes entren el dia que diu el calendari (`generatorVersionAt`).
  const now = new Date();
  const base = levelLayout(level, version ?? generatorVersionAt(now));
  // El clima del mes (la capa), els dos elements nous del mes (o, passat el seu mes, a l'atzar) i els de la temporada.
  return { ...base, elements: withSeason(withMonthly(withCover(base.elements, level, now), level, now), now) };
}

/** Una partida nova d'un nivell: la seva forma i una distribució nova de peces (`free`: un tauler a l'atzar). */
export function newGame(progress: Progress, level = progress.level, festaToo = true, free = false, seed = Math.floor(Math.random() * 2 ** 31)): State {
  const replay = level < progress.level;
  // La festa del dia: el primer nivell nou que es comença aquell dia la porta (i si es torna a provar el mateix dia).
  const today = festaToo && !free ? festaForLevel(level, !replay, new Date(), readFestaMark()) : { festa: null, mark: null };
  if (today.mark) writeFestaMark(today.mark);
  // Per als nivells antics sense registre, limitem el grau segons el tram del camí.
  const saved = replay && !free ? replayOf(level) : undefined;
  const step = saved?.step ?? (replay && !free ? Math.min(progress.step, level - 1) : progress.step);
  const base = { ...seasonalLayout(level), ...(today.festa ? { festa: today.festa.id } : {}) };
  // Els taulers a l'atzar poden portar les novetats desbloquejades al capítol de la quinzena (`quinzena.ts`).
  const extra = createRng(seed ^ 0x51ab);
  const shape = free ? ambNovetats(base, () => nextRandom(extra)) : base;
  const rng = createRng(seed);
  const before = { ...generatorStats };
  const { grid, cells, layout } = createLevelBoard(shape, rng);
  const gen = { taulers: generatorStats.boards - before.boards, taulersCurts: generatorStats.boardsShort - before.boardsShort };
  const fails = replay ? 0 : progress.fails;
  const params = levelParams(step, fails, layout.family, level, layout.elements, layout.numbers);
  // L'impuls d'un nou intent sense ★★★: una «Cadenes potenciades» de regal i, des del 2n, comodins (després de comptar l'objectiu).
  const impuls = free || (readStars()[level] ?? 0) >= 3 ? null : readImpuls(level, fails >= 3);
  // Els regals no augmenten ni el nombre de comodins exigits ni la missió.
  const moves = Math.max(params.moves, movesFor(step) + (impuls?.extraMoves ?? 0));
  // L'objectiu del Remigi del nivell: es compta sobre el tauler d'inici (els comodins, els gerros i les rajoles que hi ha).
  const objective = levelObjective({
    level,
    family: layout.family,
    elements: layout.elements,
    grid,
    cells,
    moves: movesFor(step),
    share: objectiveShare(step, fails, level, layout.numbers, layout.family),
  });
  if (impuls?.jokers) giftJokers(grid, rng, layout.mask, impuls.jokers);
  return {
    phase: 'ready',
    difficultyStep: step,
    ...(impuls ? { impuls } : {}),
    chainCharge: 0,
    level,
    ...(free ? { free: true } : {}),
    layout,
    grid,
    cells,
    rng,
    score: 0,
    movesLeft: moves,
    moves,
    // Amb objectiu, els punts només donen ★★ i ★★★: el llindar és més baix.
    target: saved?.target ?? (objective ? Math.round((params.target * OBJECTIVE_POINTS) / 10) * 10 : params.target),
    ...(objective ? { objective } : {}),
    objectiveDone: 0,
    // El faristol, amb un atzar propi a partir de la llavor (el tauler és el mateix amb faristol o sense).
    ...(hasRack(level) ? { rack: dealRack(seed, layout.numbers) } : {}),
    rackPick: null,
    // Repartim el mateix màxim d'ajuda entre els tres graons de reintent.
    help: params.help + (impuls?.extraMoves ?? 0) / 30,
    hintsLeft: params.hints,
    levelHints: params.hints,
    rhythm: params.rhythm,
    stats: NO_STATS,
    selected: null,
    moving: new Map(),
    refused: new Set(),
    motiu: new Set(),
    impacts: new Map(),
    clearing: new Map(),
    lines: [],
    blasts: [],
    fresh: new Set(),
    hint: null,
    banner: null,
    chain: 0,
    bonus: 0,
    restored: false,
    tool: null,
    burst: false,
    seed,
    gen,
    activeMs: 0,
  };
}

/** La forma d'una partida desada: la que es va desar (les antigues, el quadrat de 9×9 amb l'1–6). */
export function savedLayout(saved: SavedGame, level: number): Layout {
  if (!saved.family) return { ...legacyLayout(level), ...(saved.name ? { name: saved.name } : {}), mask: saved.mask, numbers: saved.numbers };
  const base = seasonalLayout(level, saved.version ?? GENERATOR_VERSION);
  // Els elements de temporada es queden amb la partida, encara que s'acabi el mes: les bombetes i l'estrella, o les llufes i el tortell.
  const kept: SeasonId | null = seasonOfPieces(saved.grid.flat());
  const elements = kept ? [...base.elements.filter((id) => !isSeasonElement(id)), ...SEASON_ELEMENTS[kept]] : base.elements;
  const { festa: _festa, ...plain } = base;
  return { ...plain, elements, family: saved.family, name: saved.name ?? base.name, mask: saved.mask, numbers: saved.numbers, ...(saved.festa ? { festa: saved.festa } : {}) };
}

export function initialState(progress: Progress): State {
  const saved = loadGame();
  if (!saved) return newGame(progress);
  const level = saved.level ?? progress.level;
  const { mask: _mask, numbers: _numbers, family: _family, name: _name, version: _version, level: _level, cells: _cells, objective, objectiveDone, rack, chainCharge, ...rest } = saved;
  const { objective: _new, rack: _newRack, impuls: _impuls, ...fresh } = newGame(progress, level, false);
  return {
    ...fresh,
    ...rest,
    // Les jugades que quedaven amb «Cadenes potenciades» (els comodins de regal ja són al tauler desat).
    chainCharge: chainCharge ?? 0,
    // Una partida desada d'abans dels objectius es continua sense.
    ...(objective ? { objective } : {}),
    objectiveDone: objectiveDone ?? 0,
    // Una partida desada d'abans del faristol es continua sense.
    ...(rack ? { rack } : {}),
    level,
    layout: saved.quinzena ? { ...savedLayout(saved, level), chapter: saved.quinzena } : savedLayout(saved, level),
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
export function clearTimeline(step: ClearStep, mask: Mask) {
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
  // L'estrella: quan el raig la toca, es fa gran fins als costats del tauler, s'encongeix mentre es dissol i,
  // darrere seu, totes les peces que encara hi són desapareixen.
  let starAt: number | undefined;
  if (step.star) {
    const star = step.star;
    starAt = (delays.get(key(star)) ?? 0) + STAR_PAUSE_MS;
    const gone = starAt + STAR_GROW_MS + STAR_SHRINK_MS * 0.7;
    for (const p of step.removed) {
      if (delays.has(key(p)) && delays.get(key(p))! <= starAt - STAR_PAUSE_MS) continue;
      const ring = Math.max(Math.abs(p.row - star.row), Math.abs(p.col - star.col));
      clearing.set(key(p), gone + ring * STAR_RING_MS);
    }
  }
  // Les bombetes: cadascuna esclata quan li toca i, una mica després, trenca les veïnes (que, si són bombetes, esclaten també).
  const blasts: Blast[] = [];
  for (const bulb of step.bulbs ?? []) {
    const at = (clearing.get(key(bulb.pos)) ?? last) + BULB_PAUSE_MS;
    if (bulb.kind) {
      // La llufa vola per la fila i la columna, i el confeti per les diagonals.
      const hooks = bulb.hooks ?? [];
      blasts.push({ id: key(bulb.pos), pos: bulb.pos, color: bulb.color, delay: at, kind: bulb.kind, hooks });
      for (const h of hooks) {
        const k = key(h);
        const land = at + LLUFA_FLY_MS * (0.45 + 0.1 * (Math.abs(h.row - bulb.pos.row) + Math.abs(h.col - bulb.pos.col)));
        const d = delays.get(k);
        if (!clearing.has(k) || (d !== undefined && d <= at - BULB_PAUSE_MS)) continue;
        clearing.set(k, d === undefined ? land : Math.min(d, land));
      }
      continue;
    }
    blasts.push({ id: key(bulb.pos), pos: bulb.pos, color: bulb.color, delay: at });
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const k = key({ row: bulb.pos.row + dr, col: bulb.pos.col + dc });
        const d = delays.get(k);
        if (!(dr || dc) || !clearing.has(k) || (d !== undefined && d <= at - BULB_PAUSE_MS)) continue;
        clearing.set(k, d === undefined ? at + BULB_RING_MS : Math.min(d, at + BULB_RING_MS));
      }
  }
  const cleared = clearing.size ? Math.max(0, ...clearing.values()) + (step.star ? STAR_EXPLODE_MS : EXPLODE_MS) : 0;
  const flight = (b: Blast, h: Pos) => LLUFA_FLY_MS * (0.45 + 0.1 * (Math.abs(h.row - b.pos.row) + Math.abs(h.col - b.pos.col)));
  const total = Math.max(cleared, ...blasts.map((b) => b.delay + Math.max(BULB_MS, ...(b.hooks ?? []).map((h) => flight(b, h) + 250))));
  const impacts = new Map<string, number>();
  for (const p of step.impacts ?? []) {
    if (!clearing.has(key(p))) impacts.set(key(p), delays.get(key(p)) ?? 0);
  }
  const impactEnd = impacts.size ? Math.max(...impacts.values()) + 500 : 0;
  return { clearing, impacts, rays, total: Math.max(total, impactEnd), starAt, blasts };
}

/** Com entren les peces noves en aquesta partida. */
export function spawnOf(c: State) {
  return {
    help: c.help,
    keepCascade: cascadeShare(c.layout.numbers),
    mask: c.layout.mask,
    numbers: c.layout.numbers,
    cells: c.cells,
    extras: spawnExtras(c.layout.elements),
    bulbs: dicedAsBulbs(c.layout.elements),
    ...(c.chainCharge > 0 ? { chainBoost: CHAIN_HELP_BOOST } : {}),
  };
}

/** Com queda la partida després d'una acció, per a l'historial: l'atzar, el tauler, els punts i els moviments. */
export function afterAction(c: State, grid: Grid, cells: Cells | undefined, score: number, movesLeft: number) {
  const caselles = packCells(cells ?? c.cells);
  return { rng: { ...c.rng }, tauler: packGrid(grid), ...(caselles ? { caselles } : {}), punts_total: score, moviments_queden: movesLeft };
}

/** Quant avança l'objectiu del nivell amb una acció, per a l'historial (res si no avança). */
export function objectiveOf(c: State, result: MoveResult, isMove: boolean, before: Grid = c.grid) {
  const n = c.objective ? moveProgress(c.objective, result.steps, before, c.cells, isMove).reduce((a, b) => a + b, 0) : 0;
  return n ? { objectiu: n } : {};
}

/** Els punts d'una jugada per a l'historial: els del primer pas (la combinació directa) i els de les cascades. */
export function pointsOf(result: MoveResult) {
  const first = result.steps[0];
  const direct = first && first.chain <= 1 ? first.points : 0;
  return {
    directes: direct,
    cascades: result.points - direct,
    passos: result.steps.length,
    linies: first?.lines.length ?? 0,
    multiplicador: first?.multiplier ?? 1,
  };
}
