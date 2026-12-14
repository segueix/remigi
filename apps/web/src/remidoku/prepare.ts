import { generatePuzzle, LEVELS, type Puzzle } from './remidoku';
import type { GameSpec } from './modes';

/** Retorna la cancel·lació. Sense Worker o sense el seu fitxer, també funciona fora de línia. */
export function preparePuzzle(spec: GameSpec, ready: (puzzle: Puzzle | null) => void): () => void {
  let worker: Worker | undefined;
  let timer: number | undefined;
  let stopped = false;
  function cancel() {
    stopped = true;
    worker?.terminate();
    window.clearTimeout(timer);
  }
  function finish(puzzle: Puzzle | null) {
    if (stopped) return;
    cancel();
    ready(puzzle);
  }
  function local() {
    worker?.terminate();
    if (stopped || timer !== undefined) return;
    timer = window.setTimeout(() => {
      let puzzle: Puzzle | null;
      try {
        puzzle = generatePuzzle(LEVELS[spec.level], spec.seed, spec.options);
      } catch {
        puzzle = null;
      }
      finish(puzzle);
    }, 30);
  }
  if (LEVELS[spec.level].size >= 6 && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<Puzzle | null>) => finish(e.data);
      worker.onerror = (e) => {
        e.preventDefault();
        local();
      };
      worker.onmessageerror = local;
      worker.postMessage(spec);
    } catch {
      local();
    }
  } else local();
  return cancel;
}
