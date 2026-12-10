/**
 * L'historial local de partides del RemiCrack, per analitzar com es juga de
 * debò (`tools/analitza-historial.ts`). Es desa només a l'aparell (mai no
 * s'envia enlloc) i no porta dades personals: les darreres 50 partides,
 * acabades, abandonades o en curs, en un JSON versionat. Es descarrega i
 * s'esborra des de «Com es juga» › Configuració.
 *
 * Cada partida es pot reconstruir: el tauler i l'estat aleatori de
 * l'inici, les versions (publicació, generador, regles), els paràmetres i
 * cada acció en ordre (jugades, intents que no valien, ajudes, pistes) amb
 * l'ajuda adaptativa del moment, l'estat aleatori i el tauler després de
 * cadascuna. Amb `playMove` i les mateixes accions surt el mateix tauler.
 *
 * L'escriptura es fa quan el navegador està lliure (`requestIdleCallback`) i
 * mai durant una animació; el que s'ha calculat es reaprofita.
 */
import type { ElementId } from './elements';
import type { Family } from './nivells';
import type { Rhythm } from './dificultat';
import { STAR_FACTORS, type Cells, type Grid, type Mask, type Piece, type Pos, type Rng } from './remicrack';

export const HISTORY_KEY = 'remigi:remicrack:historial';
/** La versió del format del fitxer: canvia si canvien els camps. */
export const HISTORY_VERSION = 1;
export const HISTORY_MAX = 50;
/** Com a molt, uns 1,5 MB: si es passa, es treuen les partides més velles. */
export const HISTORY_MAX_BYTES = 1_500_000;

export type GameStatus = 'en-curs' | 'guanyada' | 'perduda' | 'abandonada';
export type Cell2 = [row: number, col: number];

/** Les jugades que hi havia al tauler quan es va decidir. */
export interface Available {
  totes: number;
  /** Intercanvis de dues fitxes normals veïnes que fan un trio o una escala de fitxes normals. */
  senzilles: number;
  /** Amb daus, comodins, bombetes, portals… */
  especials: number;
  /** Dues línies o més d'entrada. */
  dobles: number;
}

/** Una acció del jugador (o una pista) durant la partida. */
export interface ActionRecord {
  /** Ordre dins de la partida (0, 1, 2…). */
  n: number;
  tipus: 'jugada' | 'invalida' | 'martell' | 'canvi' | 'noves' | 'moviments' | 'cadenes' | 'pista' | 'pista-auto' | 'faristol';
  a?: Cell2;
  b?: Cell2;
  /** Temps actiu de decisió des de la jugada anterior (ms): sense animacions, menús, explicacions ni l'app en segon pla. */
  decisioMs?: number;
  disponibles?: Available;
  /** La pista automàtica que es veia (0, cap; 1, la fitxa que batega; 2, també la direcció). */
  pistaAuto?: 0 | 1 | 2;
  /** Es veia una pista demanada. */
  pistaManual?: boolean;
  /** La fase de la pista automàtica que s'acaba de mostrar (tipus «pista-auto»). */
  fase?: 1 | 2;
  /** Punts: els de la combinació directa (primer pas) i els de les cascades. */
  punts?: { directes: number; cascades: number; passos: number; linies: number; multiplicador: number };
  /** Moviments guanyats o perduts (clepsidra, compte enrere). */
  movimentsDelta?: number;
  /** L'ajuda adaptativa de les peces noves: abans i després (si ha canviat). */
  ajuda?: { abans: number; despres: number };
  /** L'estat aleatori després de l'acció. */
  rng?: Rng;
  /** El tauler després de l'acció (compacte: `packGrid`). */
  tauler?: PackedGrid;
  /** Les caselles especials després de l'acció, si n'hi ha. */
  caselles?: PackedCells;
  punts_total?: number;
  moviments_queden?: number;
  /** Quant ha avançat l'objectiu del nivell amb aquesta acció (si en té i ha avançat). */
  objectiu?: number;
  /** Baixada del faristol: la fitxa baixada (a la casella `a`), el que sumava d'entrada i si era la sortida (la primera, amb 30). */
  faristol?: { fitxa: { color: string; valor: number; comodi?: boolean }; suma: number; sortida: boolean; ranura: number };
}

export interface GameRecord {
  id: string;
  versio: { publicacio: string; generador: number; regles: string; historial: number };
  /** Quan va començar i quan va acabar (data i hora locals, sense zona). */
  inici: string;
  final?: string;
  estat: GameStatus;
  /** La partida es va reprendre d'una de desada (abans que hi hagués historial): l'inici és el del moment de reprendre. */
  represa?: boolean;
  /** Un tauler a l'atzar (els daus del camí): la forma i la dificultat d'aquest nivell, però no compta per al camí. */
  atzar?: boolean;
  nivell: number;
  forma: Family | 'antiga';
  nom: string;
  elements: ElementId[];
  /** El grau de dificultat i els intents fallats seguits en començar. */
  grau: number;
  fallades: number;
  ritme: Rhythm;
  parametres: { objectiu: number; moviments: number; ajuda: number; pistes: number };
  estrelles: { factors: readonly number[]; llindars: number[] };
  /** L'objectiu del Remigi del nivell (trios, escales, fitxes d'un color, sortida…), si en té: ★ és complir-lo. */
  objectiu?: { tipus: string; quantitat: number; color?: string };
  /** Les fitxes del faristol en començar (si en té). `baixades`: el límit de baixades del nivell, que hi havia abans. */
  faristol?: { fitxes: { color: string; valor: number }[]; baixades?: number };
  /** L'impuls d'un nou intent sense ★★★ (`impuls.ts`): «Cadenes potenciades» de regal (0 o 1) i comodins de regal. */
  impuls?: { cadenes: number; comodins: number };
  /** La pista automàtica estava activada en començar. */
  assistencia: boolean;
  /** Es va activar o desactivar a mitja partida. */
  assistenciaCanviada?: boolean;
  /**
   * El tauler de l'inici (compacte: `packGrid`; els identificadors de les peces no fan res al joc), les caselles
   * especials i l'estat aleatori: amb les accions, es reprodueix (`unpackGrid` i `playMove`).
   */
  tauler: { grid: PackedGrid; cells?: PackedCells; rng: Rng; llavor?: number; mask: string[]; numbers: number };
  resultat?: { punts: number; estrelles: number; movimentsUsats: number; movimentsSobrants: number; bonus: number; objectiuFet?: number };
  /** Quantes vegades el generador no va arribar a les jugades senzilles que volia (taulers i peces noves). */
  generador?: { taulers: number; taulersCurts: number; recarregues: number; recarreguesCurtes: number };
  accions: ActionRecord[];
}

export interface HistoryFile {
  versio: number;
  joc: 'RemiCrack';
  partides: GameRecord[];
}

/* ---------- Format compacte del tauler ---------- */

export type PackedGrid = (string | null | Record<string, unknown>)[][];
export type PackedCells = [number, number, string, number?][];

const COLOR_CODE: Record<string, string> = { red: 'r', blue: 'b', black: 'k', orange: 'o' };
const CODE_COLOR: Record<string, string> = { r: 'red', b: 'blue', k: 'black', o: 'orange' };

/** Una peça en poc espai: «r3» (fitxa vermella del 3), «d4/3» (dau amb el 4, de 3 cares); la resta, l'objecte sense l'identificador. */
export function packPiece(p: Piece | null | undefined): string | null | Record<string, unknown> {
  if (!p) return null;
  if (p.kind === 'tile' && !p.special && !p.hidden && !p.guard && COLOR_CODE[p.color]) return `${COLOR_CODE[p.color]}${p.value}`;
  if (p.kind === 'die' && Object.keys(p).every((k) => k === 'id' || k === 'kind' || k === 'face' || k === 'faces'))
    return `d${p.face}${p.faces ? `/${p.faces}` : ''}`;
  const { id: _id, ...rest } = p as Piece & Record<string, unknown>;
  return rest;
}

export function unpackPiece(token: string | null | Record<string, unknown>, id: string): Piece | null {
  if (token === null) return null;
  if (typeof token === 'string') {
    if (token[0] === 'd') {
      const [face, faces] = token.slice(1).split('/').map(Number);
      return { id, kind: 'die', face: face!, ...(faces ? { faces } : {}) } as Piece;
    }
    return { id, kind: 'tile', color: CODE_COLOR[token[0]!], value: Number(token.slice(1)) } as Piece;
  }
  return { id, ...token } as Piece;
}

export const packGrid = (grid: Grid): PackedGrid => grid.map((row) => row.map(packPiece));
export const unpackGrid = (packed: PackedGrid): Grid => packed.map((row, r) => row.map((t, c) => unpackPiece(t, `h${r}-${c}`)));

export function packCells(cells: Cells | undefined): PackedCells | undefined {
  if (!cells) return undefined;
  const out: PackedCells = [];
  cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell) out.push(cell.n !== undefined ? [r, c, cell.kind, cell.n] : [r, c, cell.kind]);
    }),
  );
  return out.length ? out : undefined;
}

export const maskRows = (mask: Mask): string[] => mask.map((row) => row.map((on) => (on ? '1' : '0')).join(''));
export const cell2 = (p: Pos): Cell2 => [p.row, p.col];

/* ---------- Desat ---------- */

let cache: HistoryFile | null = null;
let flushHandle: number | null = null;

const empty = (): HistoryFile => ({ versio: HISTORY_VERSION, joc: 'RemiCrack', partides: [] });

/** Llegeix l'historial (un de versió desconeguda o espatllat es descarta). */
export function readHistory(): HistoryFile {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? 'null') as HistoryFile | null;
    cache = raw && raw.versio === HISTORY_VERSION && Array.isArray(raw.partides) ? raw : empty();
  } catch {
    cache = empty();
  }
  return cache;
}

/** Es queda amb les 50 darreres i, si ocupa massa, treu les més velles. */
export function trimHistory(file: HistoryFile): string {
  file.partides = file.partides.slice(-HISTORY_MAX);
  let text = JSON.stringify(file);
  while (text.length > HISTORY_MAX_BYTES && file.partides.length > 1) {
    file.partides.shift();
    text = JSON.stringify(file);
  }
  return text;
}

/** Desa ara mateix (en amagar la pàgina). */
export function flushHistory(): void {
  if (flushHandle !== null) {
    const cancel = (globalThis as { cancelIdleCallback?: (h: number) => void }).cancelIdleCallback ?? clearTimeout;
    cancel(flushHandle);
    flushHandle = null;
  }
  if (!cache) return;
  try {
    localStorage.setItem(HISTORY_KEY, trimHistory(cache));
  } catch {
    // Sense espai: es treu la meitat més vella i es torna a provar una vegada.
    cache.partides = cache.partides.slice(Math.floor(cache.partides.length / 2));
    try {
      localStorage.setItem(HISTORY_KEY, trimHistory(cache));
    } catch {
      // Res: l'historial és només per analitzar.
    }
  }
}

/** Desa quan el navegador estigui lliure: no ha de fer anar a batzegades cap animació. */
function scheduleFlush(): void {
  if (flushHandle !== null) return;
  const idle = (globalThis as { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  const run = () => {
    flushHandle = null;
    flushHistory();
  };
  flushHandle = idle ? idle(run, { timeout: 4000 }) : (setTimeout(run, 1500) as unknown as number);
}

function find(id: string): GameRecord | undefined {
  return readHistory().partides.find((g) => g.id === id);
}

/** Una partida nova a l'historial; les que es quedaven en curs passen a abandonades. */
export function startRecord(
  record: Omit<GameRecord, 'versio' | 'accions' | 'estat'> & { versio: { generador: number; regles: string } },
): GameRecord {
  const file = readHistory();
  for (const g of file.partides)
    if (g.estat === 'en-curs' && g.id !== record.id) {
      g.estat = 'abandonada';
      g.final ??= localStamp(new Date());
    }
  const full: GameRecord = {
    ...record,
    estat: 'en-curs',
    versio: { publicacio: buildVersion(), generador: record.versio.generador, regles: record.versio.regles, historial: HISTORY_VERSION },
    accions: [],
  };
  file.partides.push(full);
  file.partides = file.partides.slice(-HISTORY_MAX);
  scheduleFlush();
  return full;
}

/** Afegeix una acció a una partida (si encara hi és). */
export function recordAction(id: string | null, action: Omit<ActionRecord, 'n'>): void {
  if (!id) return;
  const game = find(id);
  if (!game) return;
  game.accions.push({ n: game.accions.length, ...action });
  scheduleFlush();
}

/** Canvia una partida (el resultat, l'estat…). */
export function updateRecord(id: string | null, change: (g: GameRecord) => void): void {
  if (!id) return;
  const game = find(id);
  if (!game) return;
  change(game);
  scheduleFlush();
}

/** Una partida en curs que es deixa (es torna a començar o se'n comença una altra). */
export function abandonRecord(id: string | null): void {
  updateRecord(id, (g) => {
    if (g.estat === 'en-curs') {
      g.estat = 'abandonada';
      g.final = localStamp(new Date());
    }
  });
}

export function hasRecord(id: string | null): boolean {
  return Boolean(id && find(id));
}

/** El fitxer per descarregar (amb sagnat, per llegir-lo). */
export function exportHistory(): string {
  return JSON.stringify(readHistory(), null, 1);
}

export function clearHistory(): void {
  cache = empty();
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Res.
  }
}

/** Les partides que hi ha a l'historial. */
export const historySize = () => readHistory().partides.length;

/** La data i l'hora locals, sense zona horària (no cal més per ordenar partides). */
export function localStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** La publicació del joc (el commit), o «local». */
export function buildVersion(): string {
  return typeof __REMIGI_BUILD__ === 'string' ? __REMIGI_BUILD__ : 'local';
}

/** Un identificador de partida (sense res de personal: l'hora i un número a l'atzar). */
export function newRecordId(now: Date, seed: number): string {
  return `${localStamp(now).replace(/[-:T]/g, '')}-${(seed >>> 0).toString(36)}`;
}

/** Els llindars de les estrelles tal com es desen. */
export const starInfo = (thresholds: number[]) => ({ factors: [...STAR_FACTORS], llindars: thresholds });

/** Només per a les proves: oblida el que hi ha a la memòria. */
export function resetHistoryCache(): void {
  cache = null;
}
