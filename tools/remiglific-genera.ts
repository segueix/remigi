/**
 * El generador de sèries noves del RemiGlífic, fora del navegador:
 *
 *   npm run remiglific:genera -- --llavor 2027 --partides 365 --sortida camí/RemiGlific-v3.json
 *   npm run remiglific:genera -- --llavor 7 --partides 5 --evita apps/web/src/remiglific/cataleg/RemiGlific-365.json
 *
 * Opcions:
 *   --llavor N     la llavor (la mateixa llavor dona sempre el mateix catàleg)
 *   --partides N   quantes partides (365 per defecte)
 *   --sortida F    on es desa el JSON (si no, s'escriu per la sortida estàndard)
 *   --evita F      un catàleg existent: no es repeteix cap dels seus problemes
 *                  (es pot repetir l'opció per evitar-ne uns quants)
 *   --versio N     la versió del catàleg (2 per defecte; vegeu el punt 3)
 *
 * El procediment (vegeu docs/REMIGLIFIC.md):
 * 1. Amb la llavor, sis combinacions inicials disjuntes, dues de quatre i
 *    quatre de tres, amb grups i escales barrejats. De les dotze fitxes que
 *    queden, sis van al jugador i tres a cada robot.
 * 2. A cada torn humà es proven totes les parelles del faristol amb el
 *    cercador exacte (memòria cau per conjunt, bit 31 sense signe). N'hi ha
 *    d'haver una de sola; no poden ser dues aportacions que es jugarien
 *    cadascuna sola, ni una parella que només allarga una combinació. Així
 *    les tres jugades obliguen a modificar la taula.
 * 3. Des de la versió 2, el jugador no pot baixar mai tres fitxes o més: ni
 *    una combinació que ja tingui al faristol ni cap altre grup de tres o més
 *    que entri a la taula, a l'inici dels torns 1 i 2. La comprovació barata
 *    (una combinació dins del faristol) es fa primer.
 * 4. Els robots juguen A, B, A, B, sempre afegint la fitxa a una combinació
 *    que ja hi és (sense tocar-ne cap altra). Cada estat es verifica per
 *    separat. La tercera fitxa de cada robot li queda al faristol.
 * 5. La dificultat ha de créixer: la primera jugada toca menys combinacions
 *    que la tercera, i cap jugada en toca menys que l'anterior. La solució de
 *    referència mou com a molt 2, 4 i 5 fitxes de la taula (`MAX_MOVED`), i
 *    la tercera en mou més que la primera. La solució de referència de
 *    cada pas és, de tots els repartiments, el que mou menys fitxes. Es
 *    prefereix que les jugades 2 i 3 reaprofitin combinacions que acaben de
 *    canviar.
 * 6. Es descarten els problemes repetits amb els colors intercanviats o la
 *    numeració invertida. Cada partida es torna a passar pel mateix
 *    verificador que el validador abans de desar-la.
 *
 * El resultat té el format del catàleg del joc i es pot comprovar amb
 * `npm run remiglific:valida -- fitxer.json`. Aquesta cerca no es fa mai al
 * telèfon.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { KNOWN_VERSIONS, parseCatalog, reconstruct, type CatalogRecord } from '../apps/web/src/remiglific/cataleg';
import { TILE_TOTAL, bit, codeOfIndex, indexesOf, popcount } from '../apps/web/src/remiglific/fitxes';
import { ALL_MELDS, createSolver, validPairs, type Solver } from '../apps/web/src/remiglific/solver';
import { STRICT_RACK_FROM_VERSION, canonicalKey, playableBeyondPair, verifyGame } from '../apps/web/src/remiglific/verificacio';

// ── Opcions ──────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const seed = Number(option('llavor') ?? 1);
const count = Number(option('partides') ?? 365);
const out = option('sortida');
const avoid = args.flatMap((arg, i) => (arg === '--evita' && args[i + 1] ? [args[i + 1]] : []));
const version = Number(option('versio') ?? 2);
const strictRack = version >= STRICT_RACK_FROM_VERSION;
if (!Number.isInteger(seed) || !Number.isInteger(count) || count < 1 || !KNOWN_VERSIONS.includes(version)) {
  console.error('Ús: npm run remiglific:genera -- --llavor N [--partides N] [--sortida fitxer.json] [--evita catàleg.json …] [--versio N]');
  process.exit(1);
}

// ── Atzar reproduïble (mulberry32) ───────────────────────────────────────────
function rngOf(s: number) {
  let a = s >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffle = <T>(list: readonly T[]): T[] => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  return { next, shuffle };
}
type Rng = ReturnType<typeof rngOf>;

// ── Taules com a llistes de màscares ─────────────────────────────────────────
const sum = (melds: readonly number[]) => melds.reduce((m, x) => (m | x) >>> 0, 0);
const meldText = (mask: number) => indexesOf(mask).map(codeOfIndex).join('');
const tilesText = (tiles: readonly number[]) => tiles.map(codeOfIndex).join('');
const isGroup = new Map(ALL_MELDS.map((m) => [m.mask, m.kind === 'group']));
const MELD_MASKS = new Set(ALL_MELDS.map((m) => m.mask));

interface Move {
  /** La taula després del pas. */
  board: number[];
  /** Les combinacions noves o modificades. */
  changed: number[];
  /** Quantes combinacions d'abans s'han tocat. */
  touched: number;
  /** Quantes fitxes de la taula canvien de combinació. */
  moved: number;
}

/** Les combinacions que contenen cada fitxa. */
const MELDS_WITH = Array.from({ length: TILE_TOTAL }, (_, i) => ALL_MELDS.filter((m) => (m.mask & bit(i)) !== 0).map((m) => m.mask));
const lowest = (mask: number) => 31 - Math.clz32(mask & -mask);

/** Tots els repartiments d'un conjunt en combinacions legals (amb un límit, per si de cas). */
function partitions(solver: Solver, mask: number, limit = 2000): number[][] {
  const out: number[][] = [];
  const go = (rest: number, acc: number[]) => {
    if (out.length >= limit) return;
    if (rest === 0) return void out.push(acc);
    for (const meld of MELDS_WITH[lowest(rest)]) {
      if (((meld & ~rest) >>> 0) !== 0) continue;
      const next = (rest & ~meld) >>> 0;
      if (solver.canPartition(next)) go(next, [...acc, meld]);
    }
  };
  if (solver.canPartition(mask)) go(mask >>> 0, []);
  return out;
}

/** Fitxes de la taula que canvien de lloc: de cada combinació retirada, es queda la part més gran. */
const movedTiles = (removed: readonly number[], changed: readonly number[]) =>
  removed.reduce((total, old) => total + popcount(old) - Math.max(...changed.map((m) => popcount((m & old) >>> 0))), 0);

/**
 * Col·loca les fitxes noves canviant tan poques combinacions com es pugui: es
 * queda el subconjunt més gran de combinacions intactes i, de tots els
 * repartiments de la resta, tria el que mou menys fitxes de la taula.
 */
function place(solver: Solver, board: readonly number[], added: number): Move | null {
  const n = board.length;
  let best: { keep: number; size: number } | null = null;
  for (let keep = (1 << n) - 1; keep >= 0; keep--) {
    let size = 0;
    let keptMask = 0;
    for (let i = 0; i < n; i++) {
      if (keep & (1 << i)) {
        size++;
        keptMask = (keptMask | board[i]) >>> 0;
      }
    }
    if (best && size <= best.size) continue;
    const rest = (sum(board) & ~keptMask | added) >>> 0;
    if (solver.canPartition(rest)) best = { keep, size };
  }
  if (!best) return null;
  const kept = board.filter((_, i) => best!.keep & (1 << i));
  const removed = board.filter((_, i) => !(best!.keep & (1 << i)));
  const restMask = (sum(board) & ~sum(kept) | added) >>> 0;
  let changed: number[] | null = null;
  let cost = Infinity;
  for (const option of partitions(solver, restMask)) {
    const c = movedTiles(removed, option) * 10 + option.length;
    if (c < cost) {
      cost = c;
      changed = option;
    }
  }
  return { board: [...kept, ...changed!], changed: changed!, touched: n - kept.length, moved: movedTiles(removed, changed!) };
}

/** La parella entra sencera en una sola combinació, i prou. */
const onlyExtends = (board: readonly number[], x: number, y: number) =>
  board.some((m) => MELD_MASKS.has((m | bit(x) | bit(y)) >>> 0));

interface HumanTurn {
  pair: [number, number];
  move: Move;
}

/** El torn humà: una sola parella vàlida, que no siguin dues jugades independents ni una simple prolongació. */
function humanTurn(solver: Solver, board: readonly number[], rack: readonly number[]): HumanTurn | null {
  const boardMask = sum(board);
  const pairs = validPairs(solver, boardMask, rack);
  if (pairs.length !== 1) return null;
  const [x, y] = pairs[0];
  if (solver.canPartition((boardMask | bit(x)) >>> 0) && solver.canPartition((boardMask | bit(y)) >>> 0)) return null;
  if (onlyExtends(board, x, y)) return null;
  const move = place(solver, board, (bit(x) | bit(y)) >>> 0);
  return move ? { pair: [x, y], move } : null;
}

/** El robot afegeix la fitxa a una combinació que ja hi és, i prou. */
function robotTurn(solver: Solver, board: readonly number[], tile: number): Move | null {
  const move = place(solver, board, bit(tile));
  return move && move.touched === 1 && move.changed.length === 1 ? move : null;
}

// ── Una partida ──────────────────────────────────────────────────────────────
const MELDS_3 = ALL_MELDS.filter((m) => popcount(m.mask) === 3);
const MELDS_4 = ALL_MELDS.filter((m) => popcount(m.mask) === 4);

function openingBoard(rng: Rng): number[] | null {
  const chosen: number[] = [];
  let used = 0;
  for (const pool of [MELDS_4, MELDS_4, MELDS_3, MELDS_3, MELDS_3, MELDS_3]) {
    const pick = rng.shuffle(pool).find((m) => ((m.mask & used) >>> 0) === 0);
    if (!pick) return null;
    chosen.push(pick.mask);
    used = (used | pick.mask) >>> 0;
  }
  const groups = chosen.filter((m) => isGroup.get(m)).length;
  if (groups < 2 || groups > 4) return null;
  return rng.shuffle(chosen);
}

/** Combinacions tocades a la jugada que havien canviat al pas anterior (reaprofitament). */
const reuse = (prevChanged: readonly number[], board: readonly number[], move: Move) =>
  prevChanged.filter((m) => board.includes(m) && !move.board.includes(m)).length;

/**
 * Fitxes de la taula que la solució de referència pot moure a cada jugada (1,
 * 2 i 3). Amb aquests límits la corba s'assembla a la del catàleg de 2026
 * (de mitjana 1,2 · 2,1 · 2,6), i la tercera sempre en mou més que la primera.
 */
const MAX_MOVED = [2, 4, 5] as const;

interface Candidate {
  record: Omit<CatalogRecord, 'id'>;
  score: number;
}

/** Des de la versió 2: amb aquest faristol no es poden baixar tres fitxes o més. */
function rackOk(solver: Solver, board: readonly number[], rack: readonly number[]): boolean {
  if (!strictRack || rack.length < 3) return true;
  const rackMask = sum(rack.map(bit));
  if (ALL_MELDS.some((m) => ((m.mask & ~rackMask) >>> 0) === 0)) return false;
  return playableBeyondPair(solver, sum(board), rack) === null;
}

function tryDeal(solver: Solver, rng: Rng, board0: number[], player: number[], bots: number[]): Candidate | null {
  if (!rackOk(solver, board0, player)) return null;
  const t1 = humanTurn(solver, board0, player);
  // Una obertura assequible.
  if (!t1 || t1.move.moved > MAX_MOVED[0]) return null;
  const rack2 = player.filter((t) => !t1.pair.includes(t));
  // Els robots: A i B juguen una fitxa cadascun a cada ronda; la tercera els queda.
  for (const a1 of rng.shuffle(bots)) {
    const mA1 = robotTurn(solver, t1.move.board, a1);
    if (!mA1) continue;
    for (const b1 of rng.shuffle(bots.filter((t) => t !== a1))) {
      const mB1 = robotTurn(solver, mA1.board, b1);
      if (!mB1) continue;
      if (!rackOk(solver, mB1.board, rack2)) continue;
      const t2 = humanTurn(solver, mB1.board, rack2);
      if (!t2 || t2.move.moved > MAX_MOVED[1]) continue;
      const rack3 = rack2.filter((t) => !t2.pair.includes(t));
      const rest = bots.filter((t) => t !== a1 && t !== b1);
      for (const a2 of rng.shuffle(rest)) {
        const mA2 = robotTurn(solver, t2.move.board, a2);
        if (!mA2) continue;
        for (const b2 of rng.shuffle(rest.filter((t) => t !== a2))) {
          const mB2 = robotTurn(solver, mA2.board, b2);
          if (!mB2) continue;
          const t3 = humanTurn(solver, mB2.board, rack3);
          if (!t3 || t3.move.moved > MAX_MOVED[2] || t3.move.moved <= t1.move.moved) continue;
          const [d1, d2, d3] = [t1.move.touched, t2.move.touched, t3.move.touched];
          if (!(d1 <= d2 && d2 <= d3 && d1 < d3)) continue;
          const leftovers = rest.filter((t) => t !== a2 && t !== b2);
          // Quina tercera fitxa queda a cada robot: les dues que sobren, a l'atzar.
          const [a3, b3] = rng.next() < 0.5 ? leftovers : [leftovers[1], leftovers[0]];
          const recent2 = [...mA1.changed, ...mB1.changed, ...t1.move.changed];
          const recent3 = [...mA2.changed, ...mB2.changed, ...t2.move.changed];
          const score =
            2 * (reuse(recent2, mB1.board, t2.move) + reuse(recent3, mB2.board, t3.move)) + (d3 - d1) + rng.next();
          return {
            score,
            record: {
              board: board0.map(meldText).join(' '),
              player: tilesText(player),
              botA: tilesText([a1, a2, a3]),
              botB: tilesText([b1, b2, b3]),
              steps: [t1.move, mA1, mB1, t2.move, mA2, mB2, t3.move].map((m) => m.changed.map(meldText).join(' ')),
            },
          };
        }
      }
    }
  }
  return null;
}

/** Una partida nova: es proven repartiments fins a trobar-ne uns quants i es queda el que reaprofita més. */
function generateOne(rng: Rng, keys: Set<string>, id: number): CatalogRecord {
  const found: Candidate[] = [];
  for (let attempt = 0; found.length < 4; attempt++) {
    // La memòria cau creix amb cada intent: es buida abans que el Map arribi al seu límit.
    if (solver.cacheSize > CACHE_LIMIT) solver = createSolver();
    const board0 = openingBoard(rng);
    if (!board0) continue;
    const free = indexesOf((~sum(board0)) >>> 0).filter((i) => i < TILE_TOTAL);
    for (let deal = 0; deal < 40 && found.length < 4; deal++) {
      const shuffled = rng.shuffle(free);
      const player = shuffled.slice(0, 6).sort((x, y) => x - y);
      const candidate = tryDeal(solver, rng, board0, player, shuffled.slice(6));
      if (!candidate) continue;
      const record = { id, ...candidate.record };
      // La mateixa verificació que el validador, abans d'acceptar-la.
      const game = reconstruct(record);
      if (verifyGame(game, solver, { strictRack }).problems.length > 0) continue;
      if (keys.has(canonicalKey(game))) continue;
      found.push(candidate);
    }
  }
  found.sort((x, y) => y.score - x.score);
  const record = { id, ...found[0].record };
  keys.add(canonicalKey(reconstruct(record)));
  return record;
}

// ── Execució ─────────────────────────────────────────────────────────────────
const started = performance.now();
/** Conjunts resolts que es guarden com a molt (el límit d'un Map és d'uns 16 milions). */
const CACHE_LIMIT = 4_000_000;
let solver = createSolver();
const rng = rngOf(seed);
const keys = new Set<string>();
for (const file of avoid) {
  for (const game of parseCatalog(JSON.parse(readFileSync(file, 'utf8'))).games) keys.add(canonicalKey(game));
}
const games: CatalogRecord[] = [];
for (let id = 1; id <= count; id++) {
  games.push(generateOne(rng, keys, id));
  if (out && id % 25 === 0) console.error(`… ${id} de ${count}`);
}
// Una partida per línia, com el catàleg del joc.
const json = `{"version":${version},"games":[\n${games.map((g) => JSON.stringify(g)).join(',\n')}\n]}\n`;
if (out) {
  writeFileSync(out, json);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.error(`✓ ${count} partides (llavor ${seed}) a ${out} · ${seconds} s. Comprova-les amb: npm run remiglific:valida -- ${out}`);
} else {
  process.stdout.write(json);
}
