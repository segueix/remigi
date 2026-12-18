import { readRecord, type SingleCatalog } from './cataleg';

export const DRAW_KEY = 'remigi:remiglific:dau:v1';

/** Un cicle sense repeticions. En començar el següent també evitem l'últim tauler. */
export function nextDraw(size: number, history: unknown, random = Math.random) {
  if (!Number.isInteger(size) || size < 1) throw new Error('El catàleg és buit.');
  const seen: number[] = Array.isArray(history) && history.length <= size &&
    history.every((id) => Number.isInteger(id) && id >= 1 && id <= size) &&
    new Set(history).size === history.length ? history : [];
  const restart = seen.length === size;
  const excluded = new Set(restart ? seen.slice(-1) : seen);
  if (size === 1) excluded.clear();
  const choices = Array.from({ length: size }, (_, i) => i + 1).filter((id) => !excluded.has(id));
  const id = choices[Math.floor(random() * choices.length)];
  return { id, history: restart ? [id] : [...seen, id] };
}

// Si el navegador bloqueja el desat, recordem les tirades durant la sessió.
let memory: number[] | undefined;

export function drawGame(catalog: SingleCatalog) {
  let history: unknown = memory;
  if (!memory) {
    try {
      history = JSON.parse(localStorage.getItem(DRAW_KEY) ?? '[]');
    } catch {
      // Sense historial llegible, comencem un cicle nou.
    }
  }
  const next = nextDraw(catalog.games.length, history);
  const game = readRecord(catalog, next.id);
  try {
    localStorage.setItem(DRAW_KEY, JSON.stringify(next.history));
    memory = undefined;
  } catch {
    memory = next.history;
  }
  return game;
}
