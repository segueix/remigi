import { createProgressStore } from '../remigraons/progress';
import { FIRST, LEVELS, OPENING } from './catalog';

export { LEVELS };
export { recordFinish, type Finish, type Progress } from '../remigraons/progress';
export const { STORE_KEY, readProgress, saveProgress } = createProgressStore('togans', LEVELS, 'v3', OPENING - FIRST);

// Els resultats avançats es poden consultar al perfil, sense obrir els antics taulers.
const previous = createProgressStore('togans', 21, 'v2');
export const readAdvanced = previous.readProgress;

export function previousSound() {
  try {
    const data = JSON.parse(localStorage.getItem(previous.STORE_KEY) ?? 'null');
    return { sound: data?.sound !== false };
  } catch { return { sound: true }; }
}
