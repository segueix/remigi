import { hashSeed, makeRng, type Rng } from '../remidoku/remidoku';

export interface Sum { a: number; b: number; total: number }
export interface Puzzle {
  zones: number[];
  given: number;
  value: number;
  sums: Sum[];
}

export const digits = [1, 2, 3, 4];
const cells = Array.from({ length: 16 }, (_, i) => i);
const edges = cells.flatMap(a => [a + 1, a + 4]
  .filter(b => b < 16 && (b % 4 !== 0 || b === a + 4))
  .map(b => ({ a, b })));

// Sis particions en zones connexes, amb 96 a 288 quadrats llatins compatibles.
const shapes = [
  '0001011122232333', '0001011122332233', '0001011123332223',
  '0001201122312333', '0001220123112333', '0011001122332233',
];

function shuffle<T>(rng: Rng, items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function regions(rng: Rng): number[] {
  const colors = shuffle(rng, [0, 1, 2, 3]);
  const shape = shapes[Math.floor(rng() * shapes.length)];
  let zones = Array.from(shape, n => colors[Number(n)]);
  if (rng() < .5) zones.reverse();
  if (rng() < .5) zones = cells.map(i => zones[i ^ 3]);
  if (rng() < .5) zones = cells.map(i => zones[i % 4 * 4 + (i >> 2)]);
  return zones;
}

export function related(zones: number[], a: number, b: number) {
  return (a >> 2) === (b >> 2) || a % 4 === b % 4 || zones[a] === zones[b];
}

/** Totes les graelles possibles amb aquestes fitxes, sense donar cap suma per bona. */
export function completions(zones: number[], values: number[]): number[][] {
  const board = values.slice();
  const results: number[][] = [];
  function visit(i: number) {
    if (i === 16) {
      results.push(board.slice());
      return;
    }
    for (const n of values[i] ? [values[i]] : digits) {
      let j = 0;
      while (j < i && (board[j] !== n || !related(zones, i, j))) j++;
      if (j === i) {
        board[i] = n;
        visit(i + 1);
      }
    }
  }
  visit(0);
  return results;
}

export function initialValues({ given, value }: Pick<Puzzle, 'given' | 'value'>) {
  return cells.map(i => i === given ? value : 0);
}

export const agrees = (board: number[], sum: Sum) => board[sum.a] + board[sum.b] === sum.total;

export function discrepancies(board: number[], sums: Sum[]) {
  return sums.flatMap((sum, i) => agrees(board, sum) ? [] : [i]);
}

/** Les cinc sumes bones han de determinar el tauler. La falsa ha de ser
 * compatible amb cadascuna i no admetre cap altra solució amb quatre de bones. */
function tryPuzzle(rng: Rng, boards: number[][]): Sum[] | null {
  const chosen = shuffle(rng, edges).slice(0, 6);
  const ends = chosen.flatMap(({ a, b }) => [a, b]);
  const vertical = chosen.filter(({ a, b }) => b - a === 4).length;
  if (vertical < 2 || vertical > 4 || new Set(ends).size < 10 ||
      ends.some(i => ends.filter(j => i === j).length > 2)) return null;
  const answer = boards[Math.floor(rng() * boards.length)];
  const clues = chosen.map(({ a, b }) => ({ a, b, total: answer[a] + answer[b] }));
  for (const clue of clues) {
    const good = clues.filter(c => c !== clue);
    const alternatives = boards.filter(board => board !== answer);
    const errors = alternatives.map(board => discrepancies(board, good).length);
    if (errors.includes(0)) continue;
    for (const total of shuffle(rng, [3, 4, 5, 6, 7])) {
      if (total === clue.total) continue;
      const suspect = { ...clue, total };
      if (alternatives.some((board, i) => errors[i] === 1 && agrees(board, suspect))) continue;
      const support = alternatives.filter(board => agrees(board, suspect));
      if (good.every(s => support.some(board => agrees(board, s)))) {
        return shuffle(rng, [...good, suspect]);
      }
    }
  }
  return null;
}

export function generate(seed: string): Puzzle {
  const rng = makeRng(hashSeed('remisospita-v1:' + seed));
  for (let layout = 0; layout < 6; layout++) {
    const zones = regions(rng);
    const given = Math.floor(rng() * 16);
    const value = 1 + Math.floor(rng() * 4);
    const boards = completions(zones, initialValues({ given, value }));
    for (let attempt = 0; attempt < 120; attempt++) {
      const sums = tryPuzzle(rng, boards);
      if (sums) return { zones, given, value, sums };
    }
  }
  return reserve;
}

// Límit de feina fins i tot en un mòbil lent. El tauler de reserva també passa les proves.
export const reserve: Puzzle = {
  zones: [1, 1, 3, 3, 2, 1, 0, 3, 2, 1, 0, 3, 2, 2, 0, 0],
  given: 8, value: 2,
  sums: [
    { a: 2, b: 3, total: 3 }, { a: 11, b: 15, total: 4 },
    { a: 13, b: 14, total: 6 }, { a: 0, b: 4, total: 7 },
    { a: 12, b: 13, total: 5 }, { a: 4, b: 8, total: 5 },
  ],
};

export function duplicates(p: Puzzle, board: number[]) {
  return cells.filter(i => board[i] && cells.some(j => i !== j && board[j] === board[i] && related(p.zones, i, j)));
}

export function solved(p: Puzzle, board: number[], suspect: number | null) {
  if (board.includes(0) || duplicates(p, board).length) return false;
  const failed = discrepancies(board, p.sums);
  return failed.length === 1 && failed[0] === suspect;
}

export interface Hint { text: string; question?: string; cells: number[]; sums: number[] }

/** Una pista explica el pas més curt des de les fitxes actuals. No dona per
 * bona la sospita, ni consulta la resposta del generador. */
export function hint(p: Puzzle, board: number[]): Hint {
  const repeats = duplicates(p, board);
  if (repeats.length) return { text: 'Hi ha un número repetit. Revisa les fitxes marcades.', cells: repeats, sums: [] };
  const options = completions(p.zones, board);
  if (!options.length) return { text: 'Les fitxes actuals impedeixen completar les files, columnes i colors. Recula un pas.', cells: [], sums: [] };
  if (!board.includes(0) && discrepancies(board, p.sums).length === 1) return { text: 'Calcula la suma de cada parella i toca el medalló que no quadra.', cells: [], sums: [] };

  // A tot subconjunt de k sumes n’hi ha d’haver almenys k − 1 de certes.
  const subsets: number[][] = [[]];
  p.sums.forEach((_, i) => subsets.push(...subsets.map(set => [...set, i])));
  subsets.sort((a, b) => a.length - b.length);
  const conflict = !options.some(b => discrepancies(b, p.sums).length <= 1);
  for (const sums of subsets) {
    if (sums.length === 1) continue;
    const clues = sums.map(i => p.sums[i]);
    const valid = options.filter(b => discrepancies(b, clues).length <= 1);
    if (!valid.length) return { text: 'Amb aquestes fitxes fallen almenys dues de les sumes marcades. Revisa les últimes jugades.', cells: [], sums };
    if (conflict) continue;
    const i = cells.find(i => !board[i] && valid.every(b => b[i] === valid[0][i]));
    if (i !== undefined) {
      const why = !sums.length ? 'Fixa’t en la fila, la columna i el color.' : sums.length === 2
        ? 'Almenys una de les dues sumes il·luminades és certa.'
        : `Almenys ${sums.length - 1} de les ${sums.length} sumes il·luminades són certes.`;
      return {
        cells: [i], sums,
        question: `${why} Quin número encaixa a la casella marcada?`,
        text: `${why} A la casella marcada només hi encaixa el ${valid[0][i]}.`,
      };
    }
  }
  return { text: 'Compara les sumes que comparteixen fitxa.', cells: [], sums: [] };
}
