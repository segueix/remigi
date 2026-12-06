/** El rècord del Tretigis a l'aparell (la classificació en té una còpia, vegeu `cloud/tretigisSync.ts`). */
export const RECORD_KEY = 'remigi:tretigis:record';

export function readRecord(): number {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(RECORD_KEY)) || 0));
  } catch {
    return 0;
  }
}

/** Desa el rècord només si és més alt que el que hi havia. */
export function saveRecord(score: number): void {
  try {
    if (score > readRecord()) localStorage.setItem(RECORD_KEY, String(Math.floor(score)));
  } catch {
    /* sense desar: el rècord només dura la sessió */
  }
}
