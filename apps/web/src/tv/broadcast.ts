import {
  DIFFICULTY_ORDER,
  applyMove,
  createEngine,
  createGame,
  type DifficultyKey,
  type GameState,
  type Meld,
  type Move,
  type PlayCandidate,
  type RemigiEngine,
  type Tile,
} from '@remigi/core';
import { pickPersonas } from '../game/bots';
import {
  EMPTY_MEMORY,
  commentTurn,
  solutionText,
  type CommentContext,
  type CommentMemory,
  type TurnComment,
} from './commentary';

/**
 * La retransmissió: la partida que es veu (gravada o en directe), els seus
 * estats i els comentaris de cada moviment. Sense React: la pantalla
 * (`TvScreen`) només hi demana el moviment següent.
 */

/** Sostre de la cerca del motor per comentar: prou per veure-hi, sense penjar la pantalla. */
export const ANALYSIS_MAX_NODES = 20000;

/** Motor només per analitzar: l'anàlisi és determinista. */
const analyst = createEngine();

/** La millor jugada de qui té el torn, segons el motor sense límits. */
export function bestFor(state: GameState, engine: RemigiEngine = analyst): PlayCandidate | null {
  if (state.status !== 'playing') return null;
  return engine.analyze(state, { playerIndex: state.currentPlayer, maxNodes: ANALYSIS_MAX_NODES }).bestPlay;
}

/** Noms dels nivells, per a la pantalla. */
export const LEVEL_NAMES: Record<DifficultyKey, string> = {
  rookie: 'novell',
  easy: 'fàcil',
  medium: 'mitjà',
  advanced: 'avançat',
  expert: 'expert',
};

/**
 * Una partida en directe: entre 2 i 4 bots amb nom i nivell a l'atzar
 * (sempre de nivells diferents, que així hi ha errors per comentar).
 */
export function newLiveGame(players: number, random: () => number = Math.random): GameState {
  const count = Math.max(2, Math.min(4, Math.round(players)));
  const personas = pickPersonas(count, random);
  const levels = [...DIFFICULTY_ORDER];
  const chosen: DifficultyKey[] = [];
  while (chosen.length < count) chosen.push(levels.splice(Math.floor(random() * levels.length), 1)[0]);
  return createGame({
    seed: Math.floor(random() * 2 ** 31),
    firstPlayer: Math.floor(random() * count),
    players: personas.map((persona, i) => ({ name: persona.name, kind: 'ai' as const, aiLevel: chosen[i] })),
  });
}

/** El moviment que fa el bot que té el torn (amb els errors humans del seu nivell). */
export function liveMove(state: GameState, engine: RemigiEngine): Move {
  return engine.play(state, { playerIndex: state.currentPlayer }).move;
}

export interface BroadcastStep {
  before: GameState;
  after: GameState;
  move: Move;
  comment: TurnComment;
  /**
   * Si el moviment és una errada, la jugada que hi havia: la taula com
   * quedava i com es diu. El «Ho veus?» del resum l'ensenya animada.
   */
  solution?: { board: Meld[]; text: string };
}

/**
 * Avança un moviment i el comenta. La memòria del comentarista es passa d'un
 * pas al següent (i es pot desar per tornar enrere).
 */
export function step(
  before: GameState,
  move: Move,
  index: number,
  memory: CommentMemory = EMPTY_MEMORY,
  engine: RemigiEngine = analyst,
  context: CommentContext = {},
  /** Sense anàlisi (els torns que el resum salta): ràpid, però sense errades ni jugada millor. */
  analyse = true,
): { step: BroadcastStep; memory: CommentMemory } {
  const after = applyMove(before, move);
  const best = analyse ? bestFor(before, engine) : null;
  const result = commentTurn({ before, after, move, index, best, context }, memory);
  const solution = best && result.comment.error ? { board: best.board, text: solutionText(before, best) } : undefined;
  return { step: { before, after, move, comment: result.comment, solution }, memory: result.memory };
}

/* ---------- Com es veu cada torn ---------- */

/**
 * Les durades de cada fase d'un torn, en mil·lisegons. Sense jugada possible
 * va ràpid però s'entén: el faristol s'ordena per números, després per colors,
 * i canvia el torn. Amb jugada va lent: primer es marquen les fitxes que
 * baixaran, després la taula canvia jugada a jugada, i la taula final es
 * queda a la vista.
 */
export interface TurnTiming {
  sortNumbers: number;
  sortColors: number;
  prepare: number;
  reveal: number;
  holdPlay: number;
}

export function turnTiming(kind: 'sense-jugada' | 'oblidada' | 'jugada'): TurnTiming {
  if (kind === 'sense-jugada') return { sortNumbers: 900, sortColors: 900, prepare: 0, reveal: 0, holdPlay: 0 };
  // Robar havent-hi jugada: una mica més a poc a poc, perquè es vegi què hi havia.
  if (kind === 'oblidada') return { sortNumbers: 1500, sortColors: 1500, prepare: 0, reveal: 0, holdPlay: 0 };
  return { sortNumbers: 0, sortColors: 0, prepare: 2200, reveal: 1400, holdPlay: 3500 };
}

/** Com es veu una fitxa: les dues còpies de cada fitxa (i els dos jokers) són iguals. */
const lookOf = (tile: Tile) => (tile.kind === 'joker' ? 'joker' : `${tile.color}-${tile.value}`);

const meldKeyOf = (meld: Meld) =>
  meld
    .map((tile) => tile.id)
    .sort()
    .join('|');

/**
 * La base de cada grup canviat: la jugada d'abans d'on surten més fitxes del
 * grup (2 o més), cada jugada d'abans com a base d'un sol grup.
 */
function basesOf(
  before: readonly Meld[],
  after: readonly Meld[],
  changed: readonly boolean[],
  broken: readonly number[],
  from: (tile: Tile) => number | undefined,
): Map<number, number> {
  const pairs: { group: number; from: number; overlap: number }[] = [];
  after.forEach((meld, group) => {
    if (!changed[group]) return;
    for (const index of broken) {
      const overlap = meld.filter((tile) => from(tile) === index).length;
      if (overlap >= 2) pairs.push({ group, from: index, overlap });
    }
  });
  pairs.sort((a, b) => b.overlap - a.overlap || a.group - b.group || a.from - b.from);
  const baseOf = new Map<number, number>();
  const used = new Set<number>();
  for (const pair of pairs) {
    if (baseOf.has(pair.group) || used.has(pair.from)) continue;
    baseOf.set(pair.group, pair.from);
    used.add(pair.from);
  }
  return baseOf;
}

/**
 * De cada fitxa n'hi ha dues còpies iguals (i dos jokers), i el motor pot
 * deixar l'una on era l'altra: a la taula no canvia res, però pels
 * identificadors semblaria que les dues fitxes s'han mogut. Aquí, les còpies
 * de la taula s'intercanvien perquè cadascuna quedi, si pot, a la seva jugada
 * d'abans (la mateixa, si la jugada es veu igual, o la base del grup nou).
 * La taula que es veu és idèntica a `after`; les fitxes del faristol no es
 * toquen.
 */
function sameLooking(before: readonly Meld[], after: readonly Meld[]): Meld[] {
  const origin = new Map<string, number>();
  before.forEach((meld, index) => meld.forEach((tile) => origin.set(tile.id, index)));
  const lookKey = (meld: readonly Tile[]) => meld.map(lookOf).sort().join('|');
  // Les jugades que es veuen igual que abans (i no porten res del faristol).
  const free = new Map<string, number[]>();
  before.forEach((meld, index) => {
    const list = free.get(lookKey(meld)) ?? [];
    list.push(index);
    free.set(lookKey(meld), list);
  });
  const same = after.map((meld) => {
    if (meld.some((tile) => !origin.has(tile.id))) return undefined;
    return free.get(lookKey(meld))?.shift();
  });
  const changed = same.map((index) => index === undefined);
  const kept = new Set(same.filter((index): index is number => index !== undefined));
  const broken = before.flatMap((_, index) => (kept.has(index) ? [] : [index]));
  // La base per com es veuen les fitxes: d'on podria sortir cadascuna.
  const pool = before.map((meld) => {
    const count = new Map<string, number>();
    for (const tile of meld) count.set(lookOf(tile), (count.get(lookOf(tile)) ?? 0) + 1);
    return count;
  });
  const baseOf = new Map<number, number>();
  {
    const pairs: { group: number; from: number; overlap: number }[] = [];
    after.forEach((meld, group) => {
      if (!changed[group]) return;
      const mine = new Map<string, number>();
      for (const tile of meld) if (origin.has(tile.id)) mine.set(lookOf(tile), (mine.get(lookOf(tile)) ?? 0) + 1);
      for (const index of broken) {
        let overlap = 0;
        for (const [look, count] of mine) overlap += Math.min(count, pool[index].get(look) ?? 0);
        if (overlap >= 2) pairs.push({ group, from: index, overlap });
      }
    });
    pairs.sort((a, b) => b.overlap - a.overlap || a.group - b.group || a.from - b.from);
    const used = new Set<number>();
    for (const pair of pairs) {
      if (baseOf.has(pair.group) || used.has(pair.from)) continue;
      baseOf.set(pair.group, pair.from);
      used.add(pair.from);
    }
  }
  const home = (group: number) => same[group] ?? baseOf.get(group);
  const result: Meld[] = after.map((meld) => [...meld]);
  const spots = new Map<string, { group: number; at: number }[]>();
  result.forEach((meld, group) =>
    meld.forEach((tile, at) => {
      if (!origin.has(tile.id)) return;
      const list = spots.get(lookOf(tile)) ?? [];
      list.push({ group, at });
      spots.set(lookOf(tile), list);
    }),
  );
  for (const list of spots.values()) {
    if (list.length !== 2) continue;
    const [a, b] = list;
    const tileA = result[a.group][a.at];
    const tileB = result[b.group][b.at];
    const stays = (tile: Tile, group: number) => (origin.get(tile.id) === home(group) ? 1 : 0);
    if (stays(tileB, a.group) + stays(tileA, b.group) > stays(tileA, a.group) + stays(tileB, b.group)) {
      result[a.group][a.at] = tileB;
      result[b.group][b.at] = tileA;
    }
  }
  return result;
}

/* ---------- Les fitxes que es mouen de la taula ---------- */

/**
 * Un pas de la jugada tal com es veu a la TV:
 * - `aixeca`: una fitxa de la taula que es mourà s'amplia al seu lloc (o, en
 *   una reordenació gran, totes les que van al mateix grup alhora);
 * - `mou`: la fitxa ampliada passa al seu grup nou (i hi queda ampliada);
 * - `completa`: el grup s'acaba amb les fitxes del faristol.
 */
export interface MoveFrame {
  board: Meld[];
  kind: 'aixeca' | 'mou' | 'completa';
  /** Les fitxes que s'aixequen o es mouen (a `completa`, cap). */
  tiles: readonly Tile[];
  /** Les fitxes de la taula que es veuen ampliades (les del grup que es fa). */
  lifted: ReadonlySet<string>;
  /** Fitxes del faristol que entren al grup en aquest pas. */
  fromRack: readonly Tile[];
  /** El grup que es fa (1, 2…) i quants grups nous o refets hi ha. */
  group: number;
  groups: number;
}

export interface MovePlan {
  frames: MoveFrame[];
  /** Fitxes que ja eren a la taula i canvien de grup (com surten als passos). */
  relocated: ReadonlySet<string>;
  /**
   * Les mateixes, amb els identificadors de la taula final: dues fitxes
   * iguals es poden haver intercanviat als passos perquè se'n moguin menys.
   */
  relocatedInAfter: ReadonlySet<string>;
  /** Fitxes que baixen del faristol. */
  fresh: ReadonlySet<string>;
}

/**
 * Com es veu una jugada pas a pas, grup a grup. Per a cada grup nou o refet,
 * primer, una a una, les fitxes que ja eren a la taula i hi van a parar
 * s'amplien al seu lloc (`aixeca`) i es mouen al grup (`mou`), on queden
 * ampliades; llavors el grup es completa amb les fitxes del faristol
 * (`completa`). Les fitxes que esperen el seu torn es queden on eren: si la
 * jugada d'on surten continua a la taula (allargada o escurçada), al seu lloc;
 * si es desfà del tot, el que en queda va al final. L'últim pas és sempre la
 * taula definitiva.
 *
 * Una fitxa no «es mou» si es queda amb la major part de la seva jugada
 * d'abans (la base del grup): allargar una escala no mou les fitxes que ja hi
 * eren.
 */
export function movePlan(before: readonly Meld[], realAfter: readonly Meld[]): MovePlan {
  const after = sameLooking(before, realAfter);
  const beforeKeys = new Set(before.map(meldKeyOf));
  const afterKeys = new Set(after.map(meldKeyOf));
  const changed = after.map((meld) => !beforeKeys.has(meldKeyOf(meld)));
  const broken = before.flatMap((meld, index) => (afterKeys.has(meldKeyOf(meld)) ? [] : [index]));
  const origin = new Map<string, number>();
  before.forEach((meld, index) => meld.forEach((tile) => origin.set(tile.id, index)));
  const fresh = new Set(after.flat().filter((tile) => !origin.has(tile.id)).map((tile) => tile.id));
  const baseOf = basesOf(before, after, changed, broken, (tile) => origin.get(tile.id));
  const isBase = new Set(baseOf.values());
  const relocated = new Set<string>();
  const relocatedInAfter = new Set<string>();
  after.forEach((meld, group) => {
    if (!changed[group]) return;
    meld.forEach((tile, at) => {
      if (origin.has(tile.id) && origin.get(tile.id) !== baseOf.get(group)) {
        relocated.add(tile.id);
        relocatedInAfter.add(realAfter[group][at].id);
      }
    });
  });

  const placed = new Set<string>();
  const done = new Set<number>();
  const render = (building: number | null): Meld[] => {
    const board: Meld[] = [];
    after.forEach((meld, group) => {
      if (!changed[group]) {
        board.push(meld);
        return;
      }
      const base = baseOf.get(group);
      const ids = new Set(meld.map((tile) => tile.id));
      if (done.has(group) || group === building) {
        const shown = done.has(group)
          ? meld
          : meld.filter((tile) => placed.has(tile.id) || (base !== undefined && origin.get(tile.id) === base));
        /*
         * El que queda de la base i va a un altre grup, encara no mogut, es
         * queda enganxat a la jugada (on era) fins al seu pas `mou`: així es
         * veu aixecar-se i marxar.
         */
        const waiting = base === undefined ? [] : before[base].filter((tile) => !ids.has(tile.id) && !placed.has(tile.id));
        board.push([...shown, ...waiting]);
      } else if (base !== undefined) {
        board.push(before[base].filter((tile) => !placed.has(tile.id)));
      }
    });
    for (const from of broken) {
      if (!isBase.has(from)) board.push(before[from].filter((tile) => !placed.has(tile.id)));
    }
    return board.filter((meld) => meld.length > 0);
  };

  const groups = changed.flatMap((isChanged, index) => (isChanged ? [index] : []));
  const frames: MoveFrame[] = [];
  groups.forEach((group, order) => {
    const lifted = new Set<string>();
    const common = { group: order + 1, groups: groups.length };
    const coming = after[group].filter((t) => relocated.has(t.id));
    // D'una en una; en una reordenació gran, les del mateix grup alhora.
    const batches = relocated.size > ONE_BY_ONE_MAX ? (coming.length > 0 ? [coming] : []) : coming.map((tile) => [tile]);
    for (const tiles of batches) {
      tiles.forEach((tile) => lifted.add(tile.id));
      frames.push({ ...common, kind: 'aixeca', tiles, board: render(group), lifted: new Set(lifted), fromRack: [] });
      tiles.forEach((tile) => placed.add(tile.id));
      frames.push({ ...common, kind: 'mou', tiles, board: render(group), lifted: new Set(lifted), fromRack: [] });
    }
    const fromRack = after[group].filter((tile) => fresh.has(tile.id));
    fromRack.forEach((tile) => placed.add(tile.id));
    frames.push({ ...common, kind: 'completa', tiles: [], board: render(group), lifted: new Set(lifted), fromRack });
    done.add(group);
  });
  if (frames.length === 0) {
    frames.push({ kind: 'completa', tiles: [], board: [...after], lifted: new Set(), fromRack: [], group: 0, groups: 0 });
  }
  return { frames, relocated, relocatedInAfter, fresh };
}

/**
 * Quant dura cada pas de `movePlan`, en mil·lisegons. Cada fitxa que es mou es
 * queda ampliada al seu lloc 3 segons perquè es vegi quina és, viatja en poc
 * més d'1 s i el grup complet es mostra 1,6 s. Si la jugada mou moltes fitxes
 * o refà molts grups, tot s'escurça en proporció perquè la jugada no passi
 * gaire de 25 s (`REVEAL_BUDGET_MS`), però mai per sota d'uns mínims que
 * encara deixin seguir-ho.
 */
export function moveTiming(frames: readonly MoveFrame[]): { lift: number; move: number; complete: number } {
  const count = (kind: MoveFrame['kind']) => frames.filter((frame) => frame.kind === kind).length;
  const total = count('aixeca') * 3000 + count('mou') * 1100 + count('completa') * 1600;
  const k = Math.min(1, REVEAL_BUDGET_MS / Math.max(1, total));
  const scaled = (ms: number, floor: number) => Math.max(floor, Math.floor((ms * k) / 100) * 100);
  return { lift: scaled(3000, 800), move: scaled(1100, 800), complete: scaled(1600, 600) };
}

/** El temps que hauria de durar, com a molt, una jugada pas a pas (vegeu `moveTiming`). */
export const REVEAL_BUDGET_MS = 25000;

/** Fins a quantes fitxes mogudes en una jugada es mouen d'una en una (més, grup a grup). */
export const ONE_BY_ONE_MAX = 8;
