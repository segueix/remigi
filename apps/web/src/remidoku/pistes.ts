import { COLOR_LABELS } from '@remigi/core';
import { cellPos, neighbours, rackIds, sameTile, type Placement, type Puzzle } from './remidoku';

export interface Hint {
  id: number;
  from: number | null;
  to: number;
}

/** Passos fins a una solució. Es recomputa després de cada moviment, sense saltar
 * per damunt d'altres fitxes ni tornar-ne cap al faristol. */
export function nextHint(p: Puzzle, placed: Placement): Hint | null {
  const tile = (c: number) => p.pool[placed[c]];
  const rack = rackIds(p, placed);
  const cells = p.open.flatMap((o, c) => o ? [c] : []);
  for (const to of cells) {
    if (tile(to)) continue;
    const id = rack.find((i) => sameTile(p.pool[i], p.solution[to]));
    if (id !== undefined) return { id, from: null, to };
  }

  // Si no queda cap coincidència, omplim els buits abans de reordenar.
  // Així una pista inicial mai no s’ha de desplaçar a un buit.
  if (rack.length) return { id: rack[0], from: null, to: cells.find(c => !tile(c))! };

  // Si totes les descol·locades es poden corregir per parelles, com a l'inici,
  // troba l'aparellament complet abans de suggerir el primer intercanvi.
  const wrong = cells.filter((c) => !sameTile(tile(c), p.solution[c]));
  if (!wrong.length) return null;
  function pairs(rest: number[]): boolean {
    if (!rest.length) return true;
    const [a, ...tail] = rest;
    return neighbours(p, a).some((b) => tail.includes(b) && sameTile(tile(a), p.solution[b])
      && sameTile(tile(b), p.solution[a]) && pairs(tail.filter((v) => v !== b)));
  }
  if (!rack.length) {
    const from = wrong[0];
    const to = neighbours(p, from).find((b) => sameTile(tile(from), p.solution[b])
      && sameTile(tile(b), p.solution[from]) && pairs(wrong.filter((c) => c !== from && c !== b)));
    if (to !== undefined) return { id: placed[from], from, to };
  }

  // Després de jugades lliures, fixa mentalment les fulles d'un arbre en
  // ordre invers. El que queda sempre és connex. Cada pas acosta la fitxa
  // que toca (o un buit per poder-la posar) sense desfer les fulles resoltes.
  const active = new Set(cells);
  const path = (start: number) => {
    const queue = [start];
    const parent = new Map([[start, -1]]);
    for (const c of queue) for (const n of neighbours(p, c)) {
      if (!active.has(n) || parent.has(n)) continue;
      parent.set(n, c);
      queue.push(n);
    }
    return { queue, parent };
  };
  for (const target of path(cells[0]).queue.reverse()) {
    if (sameTile(tile(target), p.solution[target])) {
      active.delete(target);
      continue;
    }
    const { queue, parent } = path(target);
    const from = queue.find((c) => sameTile(tile(c), p.solution[target]));
    if (from !== undefined) return { id: placed[from], from, to: parent.get(from)! };
    return null;
  }
  return null;
}

export function hintText(p: Puzzle, h: Hint) {
  const pos = (c: number) => {
    const { row, col } = cellPos(p, c);
    return `fila ${row}, columna ${col}`;
  };
  const t = p.pool[h.id];
  const name = `${t.n} ${COLOR_LABELS[t.c]}`;
  return h.from === null
    ? { look: 'Mira la casella marcada. Tria una fitxa del faristol per omplir-la.',
        why: `Posa el ${name} a la casella marcada (${pos(h.to)}).` }
    : { look: 'Mira la fitxa marcada i les seves veïnes. Cal moure-la un pas.',
        why: `Mou el ${name} de la casella turquesa a la groga (${pos(h.to)}).` };
}
