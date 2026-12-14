import { COLOR_LABELS } from '@remigi/core';
import { cellPos, RACK, rackIds, sameTile, type Placement, type Puzzle } from './remidoku';

export interface Hint {
  id: number;
  from: number | null;
  to: number;
}

/** Omple un buit correcte o allibera una fitxa mal situada. */
export function nextHint(p: Puzzle, placed: Placement): Hint | null {
  const rack = rackIds(p, placed);
  for (const run of p.runs) for (const to of run) {
    if (placed[to] !== undefined) continue;
    const id = rack.find(i => sameTile(p.pool[i], p.solution[to]));
    if (id !== undefined) return { id, from: null, to };
  }
  const from = p.open.findIndex((open, c) => open && placed[c] !== undefined &&
    !sameTile(p.pool[placed[c]], p.solution[c]));
  return from < 0 ? null : { id: placed[from], from, to: RACK };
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
    : { look: 'Revisa la fitxa marcada. Cal alliberar aquesta casella.',
        why: `Torna el ${name} al faristol (${pos(h.from)}).` };
}
