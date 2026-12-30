import { valid } from '../remicolles/puzzle';

// Regles del RemiPlec. Una fitxa és color * 10 + número, i cap fitxa es repeteix.

export interface Sheet {
  cols: number;
  rows: number;
  /** Les fitxes de cada casella, fila per fila. Al començament n'hi ha una o cap. */
  piles: readonly (readonly number[])[];
}
/** Per on es plega: `n` és entre les columnes n i n + 1, i `-n` entre les files n i n + 1. */
export type Crease = number;

const numbers = Array.from({ length: 36 }, (_, i) => Math.floor(i / 9) * 10 + i % 9 + 1);
const sorted = (tiles: readonly number[]) => [...tiles].sort((a, b) => a - b);

/** Dues fitxes poden compartir casella si són del mateix número o del mateix color. */
const match = (a: number, b: number) => a % 10 === b % 10 || Math.floor(a / 10) === Math.floor(b / 10);
/** Dues fitxes d'una pila que no poden anar juntes, o null si totes hi poden anar. */
export const clashOf = (pile: readonly number[]) =>
  pile.flatMap((a, i) => pile.slice(i + 1).map(b => [a, b] as const)).find(([a, b]) => !match(a, b)) ?? null;
/** Si la pila és just un grup o una escala. L'ordre no compta. */
export const isSet = (pile: readonly number[]) => pile.length > 2 && valid(sorted(pile));

export const isDone = ({ piles }: Sheet) => piles.every(pile => !pile.length);
/** Totes les ratlles del full. */
export const creases = ({ cols, rows }: Pick<Sheet, 'cols' | 'rows'>): Crease[] =>
  [...Array.from({ length: cols - 1 }, (_, i) => i + 1), ...Array.from({ length: rows - 1 }, (_, i) => -i - 1)];

/**
 * On va cada casella en plegar: la part petita cau girada damunt de la gran, que no es mou.
 * `flap` és on comença i on acaba la part que gira, i `shift` on comença la que queda.
 */
export function landing({ cols, rows }: Pick<Sheet, 'cols' | 'rows'>, crease: Crease) {
  const upright = crease > 0, at = Math.abs(crease), size = upright ? cols : rows, near = at < size - at;
  const flap = near ? [0, at] as const : [at, size] as const, shift = near ? at : 0, kept = near ? size - at : at;
  const cells = Array.from({ length: cols * rows }, (_, cell) => {
    const x = cell % cols, y = Math.floor(cell / cols), k = upright ? x : y;
    const along = (k >= flap[0] && k < flap[1] ? 2 * at - 1 - k : k) - shift;
    return upright ? y * kept + along : along * cols + x;
  });
  return { cols: upright ? kept : cols, rows: upright ? rows : kept, cells, flap, shift, upright, at };
}
/** El full plegat, abans que marxin els conjunts fets. */
export function press(sheet: Sheet, crease: Crease): Sheet {
  const { cols, rows, cells } = landing(sheet, crease), piles: number[][] = Array.from({ length: cols * rows }, () => []);
  sheet.piles.forEach((pile, cell) => piles[cells[cell]].push(...pile));
  return { cols, rows, piles };
}
/** El full després d'un plec, o null si ajunta fitxes que no poden anar juntes. */
export function fold(sheet: Sheet, crease: Crease): Sheet | null {
  if (!creases(sheet).includes(crease)) return null;
  const { cols, rows, piles } = press(sheet, crease);
  if (piles.some(clashOf)) return null;
  return { cols, rows, piles: piles.map(pile => isSet(pile) ? [] : pile) };
}
/** El full després d'uns quants plecs. Tots han de ser bons. */
export const replay = (sheet: Sheet, way: readonly Crease[]) => way.reduce((sheet, crease) => fold(sheet, crease)!, sheet);
export const moves = (sheet: Sheet) => creases(sheet).filter(crease => fold(sheet, crease));
export const keyOf = ({ cols, piles }: Sheet) => cols + ':' + piles.map(pile => sorted(pile).join('.')).join('|');

/** Tots els grups i les escales de tres fitxes o més. */
const sets = [
  ...Array.from({ length: 9 }, (_, i) => [1, 11, 21, 31].map(tile => tile + i)).flatMap(group => [group, ...group.map(out => group.filter(tile => tile !== out))]),
  ...numbers.flatMap(first => Array.from({ length: 7 }, (_, more) => Array.from({ length: more + 3 }, (_, i) => first + i))).filter(run => valid(run) && numbers.includes(run[run.length - 1])),
];
const known = new Map<string, boolean>();
function shares(piles: readonly (readonly number[])[]): boolean {
  if (!piles.length) return true;
  const key = piles.map(pile => sorted(pile).join('.')).sort().join('|'), before = known.get(key);
  if (before !== undefined) return before;
  const [first] = [...piles].sort((a, b) => b.length - a.length || a[0] - b[0]);
  const possible = sets.some(set => {
    if (!first.every(tile => set.includes(tile))) return false;
    const inside = piles.filter(pile => pile.every(tile => set.includes(tile)));
    return inside.flat().length === set.length && shares(piles.filter(pile => !inside.includes(pile)));
  });
  known.set(key, possible);
  return possible;
}
/** Si les piles es podrien ajuntar en grups i escales sencers, sense mirar on són. */
export const canFinish = ({ piles }: Sheet) => shares(piles.filter(pile => pile.length));

/** Els plecs per fer marxar totes les fitxes, o null si ja no es pot. `states` és el que ha costat de trobar. */
export function solve(from: Sheet) {
  const seen = new Set<string>();
  function visit(sheet: Sheet): Crease[] | null {
    if (isDone(sheet)) return [];
    const key = keyOf(sheet);
    if (seen.has(key)) return null;
    seen.add(key);
    if (!canFinish(sheet)) return null;
    for (const crease of moves(sheet)) {
      const rest = visit(fold(sheet, crease)!);
      if (rest) return [crease, ...rest];
    }
    return null;
  }
  const way = visit(from);
  return { way, states: seen.size };
}

/** Quantes columnes i les caselles fila per fila: les fitxes en base 36, nou números per color, i un punt si és en blanc. */
export function decode(text: string): Sheet {
  const cols = Number(text[0]), piles = [...text.slice(1)].map(c => c === '.' ? [] : [numbers[parseInt(c, 36)]]);
  return { cols, rows: piles.length / cols, piles };
}
export const encode = ({ cols, piles }: Sheet) => cols + piles.map(([tile]) => tile ? numbers.indexOf(tile).toString(36) : '.').join('');
