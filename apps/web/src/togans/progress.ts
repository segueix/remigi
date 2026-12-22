import { createProgressStore } from '../series/store';

// Els resultats avançats es poden consultar al perfil, sense obrir els antics taulers.
export const readAdvanced = createProgressStore('togans', 21, 'v2').readProgress;
