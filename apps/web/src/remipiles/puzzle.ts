import { valid } from '../remicolles/puzzle';
import { links } from '../remisalts/puzzle';

// Regles del RemiPiles. Cada pila va de baix a dalt i una fitxa és color * 10 + número.
export const HEIGHT = 4;
export type Piles = number[][];
/** De quina pila a quina altra. */
export type Move = [from: number, to: number];

export const isDone = (pile: readonly number[]) => pile.length >= 3 && valid([...pile]);
export const solved = (piles: Piles) => piles.every(pile => !pile.length || isDone(pile));

export function canMove(piles: Piles, from: number, to: number) {
  const source = piles[from], target = piles[to];
  return from !== to && !!source?.length && !!target && target.length < HEIGHT &&
    (!target.length || links(target[target.length - 1], source[source.length - 1]));
}

export function apply(piles: Piles, [from, to]: Move): Piles {
  const tile = piles[from][piles[from].length - 1];
  return piles.map((pile, i) => i === from ? pile.slice(0, -1) : i === to ? [...pile, tile] : pile);
}

/** Els moviments que canvien alguna cosa. Passar una fitxa sola a un lloc buit no en canvia cap. */
export function moves(piles: Piles) {
  const list: Move[] = [];
  const firstEmpty = piles.findIndex(pile => !pile.length);
  piles.forEach((source, from) => piles.forEach((target, to) => {
    if (canMove(piles, from, to) && (target.length || (source.length > 1 && to === firstEmpty))) list.push([from, to]);
  }));
  return list;
}

/** Fitxes que segur que s'hauran de moure: les que tenen a sota alguna cosa que no hi encaixa. */
function misplaced(piles: Piles) {
  let count = 0;
  for (const pile of piles) {
    let good = pile.length;
    while (good > 1 && !valid(pile.slice(0, good))) good--;
    count += pile.length - good;
  }
  return count;
}

const keyOf = (piles: Piles) => piles.map(pile => pile.join('.')).sort().join('|');

/**
 * Busca una solució curta amb A* ponderat. Torna null si no n'hi ha cap i
 * undefined si s'esgota el límit de posicions sense saber-ho.
 */
export function solve(start: Piles, limit = 40_000): Move[] | null | undefined {
  interface Node { piles: Piles; depth: number; previous?: Node; move?: Move }
  const queue: Node[][] = [[{ piles: start, depth: 0 }]];
  const seen = new Set([keyOf(start)]);
  for (let cost = 0, visited = 0; cost < queue.length; cost++) {
    const bucket = queue[cost];
    while (bucket?.length) {
      const node = bucket.pop()!;
      if (solved(node.piles)) {
        const path: Move[] = [];
        for (let n: Node | undefined = node; n?.move; n = n.previous) path.push(n.move);
        return path.reverse();
      }
      if (++visited > limit) return undefined;
      for (const move of moves(node.piles)) {
        const piles = apply(node.piles, move);
        const key = keyOf(piles);
        if (seen.has(key)) continue;
        seen.add(key);
        // El cost mai no pot baixar del que ja s'ha recorregut.
        const at = Math.max(cost, node.depth + 1 + 2 * misplaced(piles));
        (queue[at] ??= []).push({ piles, depth: node.depth + 1, previous: node, move });
      }
    }
  }
  return null;
}

/** «piles buides:pila.pila.…», amb dues xifres per fitxa. */
export const encode = (piles: Piles) => piles.filter(p => !p.length).length + ':' +
  piles.filter(p => p.length).map(pile => pile.map(t => String(t).padStart(2, '0')).join('')).join('.');

export function decode(text: string): Piles {
  const [empty, full] = text.split(':');
  return [...full.split('.').map(pile => pile.match(/../g)!.map(Number)), ...Array.from({ length: Number(empty) }, () => [])];
}
